import { create } from "zustand";
import {
  adminHealthRecords, adminListings, adminSellers, adminUsers, auditSeed, currentAdmin, type AuditSeed,
} from "@/data/admin";
import { timestampNow } from "@/lib/admin";

export type AuditEntry = AuditSeed;
type EntryInput = Pick<AuditEntry, "action" | "target" | "area"> & { actor?: string };

/**
 * Moderation decisions for the parts of the console that still run on sample data (sellers, listings, health records,
 * users, orders and payouts). Kept in memory only. Payments, animals and veterinarians live in the database and are
 * changed through server actions, not here.
 */
interface AdminState {
  /** Decisions made this session, keyed like "seller:s1". */
  decisions: Record<string, string>;
  /** Newest first. */
  log: AuditEntry[];
  decide: (key: string, value: string, entry: EntryInput) => void;
  record: (entry: EntryInput) => void;
}

const makeEntry = (n: number, entry: EntryInput): AuditEntry => ({
  id: `local-${n}`,
  at: timestampNow(),
  actor: entry.actor ?? currentAdmin.name,
  action: entry.action,
  target: entry.target,
  area: entry.area,
});

export const useAdminStore = create<AdminState>()((set, get) => ({
  decisions: {},
  log: [],

  decide: (key, value, entry) => {
    const next = makeEntry(get().log.length + 1, entry);
    set((s) => ({ decisions: { ...s.decisions, [key]: value }, log: [next, ...s.log] }));
  },

  record: (entry) => {
    const next = makeEntry(get().log.length + 1, entry);
    set((s) => ({ log: [next, ...s.log] }));
  },
}));

export const allAuditEntries = (local: AuditEntry[]): AuditEntry[] => [...local, ...auditSeed];

/** What the database reports as waiting. The admin layout reads it on the server and passes it down. */
export interface ServerCounts {
  /** Payments held for an order. */
  held: number;
  /** Animal registrations waiting to be verified. */
  animals: number;
  /** Veterinarians waiting to be approved. */
  vets: number;
  /** Orders under dispute. */
  orders: number;
  /** Payout requests waiting for a decision. */
  payouts: number;
}

/** Items still waiting for an admin: database counts plus this session's decisions on the sample-data areas. */
export const usePendingCounts = (server: ServerCounts) => {
  const decisions = useAdminStore((s) => s.decisions);
  return {
    sellers: adminSellers.filter((s) => (decisions[`seller:${s.id}`] ?? s.status) === "Pending").length,
    users: adminUsers.filter((u) => u.role !== "Veterinarian" && (decisions[`user:${u.id}`] ?? u.status) === "Pending").length,
    vets: server.vets,
    animals: server.animals,
    listings: adminListings.filter((l) => ["Pending review", "Flagged"].includes(decisions[`listing:${l.id}`] ?? l.status)).length,
    records: adminHealthRecords.filter((r) => (decisions[`record:${r.id}`] ?? r.status) === "Pending").length,
    /** Payout requests waiting for a decision, plus payments held in escrow. */
    payouts: server.payouts + server.held,
    /** Orders under dispute. */
    orders: server.orders,
  };
};
