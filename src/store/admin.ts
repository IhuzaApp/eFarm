import { create } from "zustand";
import {
  adminAnimalRegistrations, adminHealthRecords, adminListings, adminOrders, adminPayouts, adminSellers, adminUsers,
  auditSeed, currentAdmin, type AuditSeed,
} from "@/data/admin";
import { MAX_CODE_ATTEMPTS, escrowRecords, getEscrow, normalizeCode, type EscrowRecord, type EscrowStatus, type ReleasedBy } from "@/data/escrow";
import { timestampNow } from "@/lib/admin";

export type AuditEntry = AuditSeed;
type EntryInput = Pick<AuditEntry, "action" | "target" | "area"> & { actor?: string };

export interface EscrowOutcome {
  status: "Released" | "Refunded";
  by: ReleasedBy;
  at: string;
}

export type CodeResult = "released" | "wrong" | "locked" | "unavailable";

interface AdminState {
  /** Decisions made this session, keyed like "seller:s1". Kept in memory only (demo). */
  decisions: Record<string, string>;
  /** Newest first. */
  log: AuditEntry[];
  /** Payments released or refunded this session. */
  escrow: Record<string, EscrowOutcome | undefined>;
  /** Wrong confirmation-code attempts per order. */
  attempts: Record<string, number>;
  decide: (key: string, value: string, entry: EntryInput) => void;
  record: (entry: EntryInput) => void;
  releaseEscrow: (orderId: string, by: ReleasedBy) => void;
  refundEscrow: (orderId: string) => void;
  /** Admins can see a confirmation code only after revealing it, and every reveal is logged. */
  revealCode: (orderId: string) => void;
  /** The seller enters the code the buyer gave them. */
  submitCode: (orderId: string, input: string) => CodeResult;
}

const makeEntry = (n: number, entry: EntryInput): AuditEntry => ({
  id: `local-${n}`,
  at: timestampNow(),
  actor: entry.actor ?? currentAdmin.name,
  action: entry.action,
  target: entry.target,
  area: entry.area,
});

const escrowTarget = (orderId: string): string => `${orderId}, ${getEscrow(orderId)?.item ?? "order"}`;

export const useAdminStore = create<AdminState>()((set, get) => ({
  decisions: {},
  log: [],
  escrow: {},
  attempts: {},

  decide: (key, value, entry) => {
    const next = makeEntry(get().log.length + 1, entry);
    set((s) => ({ decisions: { ...s.decisions, [key]: value }, log: [next, ...s.log] }));
  },

  record: (entry) => {
    const next = makeEntry(get().log.length + 1, entry);
    set((s) => ({ log: [next, ...s.log] }));
  },

  releaseEscrow: (orderId, by) => {
    const entry = makeEntry(get().log.length + 1, {
      action: by === "Admin" ? "Manually released payment" : "Payment released with the buyer's code",
      target: escrowTarget(orderId),
      area: "Finance",
      actor: by === "Admin" ? undefined : "System",
    });
    set((s) => ({
      decisions: { ...s.decisions, [`escrow:${orderId}`]: "Released" },
      escrow: { ...s.escrow, [orderId]: { status: "Released", by, at: entry.at } },
      log: [entry, ...s.log],
    }));
  },

  refundEscrow: (orderId) => {
    const entry = makeEntry(get().log.length + 1, { action: "Refunded buyer", target: escrowTarget(orderId), area: "Finance" });
    set((s) => ({
      decisions: { ...s.decisions, [`escrow:${orderId}`]: "Refunded" },
      escrow: { ...s.escrow, [orderId]: { status: "Refunded", by: "Admin", at: entry.at } },
      log: [entry, ...s.log],
    }));
  },

  revealCode: (orderId) => {
    const entry = makeEntry(get().log.length + 1, { action: "Viewed confirmation code", target: escrowTarget(orderId), area: "Finance" });
    set((s) => ({ log: [entry, ...s.log] }));
  },

  submitCode: (orderId, input) => {
    const record = getEscrow(orderId);
    const { decisions, attempts } = get();
    if (!record || (decisions[`escrow:${orderId}`] ?? record.status) !== "Held") return "unavailable";

    const used = attempts[orderId] ?? 0;
    if (used >= MAX_CODE_ATTEMPTS) return "locked";

    if (normalizeCode(input) === record.code) {
      get().releaseEscrow(orderId, "Buyer code");
      return "released";
    }

    const nextUsed = used + 1;
    set((s) => ({ attempts: { ...s.attempts, [orderId]: nextUsed } }));
    if (nextUsed >= MAX_CODE_ATTEMPTS) {
      const entry = makeEntry(get().log.length + 1, { action: "Confirmation code locked after 3 wrong attempts", target: escrowTarget(orderId), area: "Finance", actor: "System" });
      set((s) => ({ log: [entry, ...s.log] }));
      return "locked";
    }
    return "wrong";
  },
}));

export const allAuditEntries = (local: AuditEntry[]): AuditEntry[] => [...local, ...auditSeed];

/** The state of the payment held for an order, after this session's decisions. */
export const escrowStatusOf = (decisions: Record<string, string>, record: EscrowRecord): EscrowStatus =>
  (decisions[`escrow:${record.orderId}`] as EscrowStatus | undefined) ?? record.status;

/** Items still waiting for an admin, using each item's effective status after this session's decisions. */
export const usePendingCounts = () => {
  const decisions = useAdminStore((s) => s.decisions);
  const waitingOrders = adminOrders.filter((o) => o.status === "Requested" && !decisions[`orderq:${o.id}`]).length;
  const disputes = adminOrders.filter((o) => decisions[`order:${o.id}`] === "Disputed" || (o.dispute && decisions[`order:${o.id}`] !== "Resolved")).length;
  const heldPayments = escrowRecords.filter((e) => (decisions[`escrow:${e.orderId}`] ?? e.status) === "Held").length;
  return {
    sellers: adminSellers.filter((s) => (decisions[`seller:${s.id}`] ?? s.status) === "Pending").length,
    users: adminUsers.filter((u) => (decisions[`user:${u.id}`] ?? u.status) === "Pending").length,
    vets: adminUsers.filter((u) => u.role === "Veterinarian" && (decisions[`user:${u.id}`] ?? u.status) === "Pending").length,
    animals: adminAnimalRegistrations.filter((r) => (decisions[`animal:${r.id}`] ?? r.status) === "Pending").length,
    listings: adminListings.filter((l) => ["Pending review", "Flagged"].includes(decisions[`listing:${l.id}`] ?? l.status)).length,
    records: adminHealthRecords.filter((r) => (decisions[`record:${r.id}`] ?? r.status) === "Pending").length,
    /** Payouts waiting for approval, plus payments held in escrow. */
    payouts: adminPayouts.filter((p) => (decisions[`payout:${p.id}`] ?? p.status) === "Pending").length + heldPayments,
    /** Orders waiting for approval, plus orders under dispute. */
    orders: waitingOrders + disputes,
  };
};
