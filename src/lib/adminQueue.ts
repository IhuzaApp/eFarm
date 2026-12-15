import { accountChecks, adminHealthRecords, adminListings, adminSellers, adminUsers } from "@/data/admin";
import type { PayoutRow } from "@/lib/finance";
import { getAnimalCategory } from "@/data/categories";
import { MAX_CODE_ATTEMPTS, sellerPayout } from "@/lib/escrow";
import { daysUntil, formatDate } from "@/lib/farm";
import { marketItems } from "@/lib/market";
import { formatMoney } from "@/lib/utils";
import type { HeldPayment } from "@/types/orders";
import type { AnimalSummary, VetSummary } from "@/types/registry";

/**
 * What waits for an admin:
 * - Payment: money held for an order until the buyer's confirmation code is entered (an admin can release it by hand)
 * - Payout: requests from sellers and vets to be paid
 * - Animal: newly registered animals that need verifying, and new listings to review
 * - Account: new user, seller and veterinarian accounts that need verifying
 *
 * Payments, payouts, animal registrations and veterinarians come from the database. The rest still runs on sample data.
 */
export type QueueKind = "Payment" | "Animal" | "Account" | "Health record" | "Payout";
export type QueueTone = "success" | "warning" | "danger" | "info" | "neutral";

/** Actions that change the database go through a server action named here. The rest are stored as session decisions. */
export type QueueHandler =
  | "release-payment" | "refund-payment" | "approve-payout" | "reject-payout"
  | "verify-animal" | "reject-animal" | "approve-vet" | "reject-vet";

/** Handlers that move money or approve it. The admin has to confirm these with their password. */
export const passwordHandlers: QueueHandler[] = ["release-payment", "refund-payment", "approve-payout", "reject-payout"];

export interface QueueAction {
  label: string;
  tone: "approve" | "danger" | "neutral";
  /** Value stored as the decision. */
  value: string;
  /** Audit log wording. */
  action: string;
  handler?: QueueHandler;
}

export interface QueueItem {
  key: string;
  kind: QueueKind;
  title: string;
  subtitle: string;
  /** Third line of the list card, for example the type of request. */
  request: string;
  chip: { label: string; tone: QueueTone };
  stat: string;
  alert?: string;
  waitingDays: number;
  details: [string, string][];
  documents: string[];
  decisionKey: string;
  area: string;
  actions: QueueAction[];
  href: string;
  /** A value kept hidden until an admin asks for it. Asking is recorded in the audit log. */
  secret?: { label: string };
  /** The database row a server action works on: an order number, an animal ID or a user ID. */
  refId?: string;
}

export const queueKinds: QueueKind[] = ["Payment", "Animal", "Account", "Health record", "Payout"];

const waiting = (iso: string): number => Math.max(0, -daysUntil(iso.slice(0, 10)));

const listingCount = (name: string): number =>
  marketItems.filter((i) => (i.kind === "pet" ? i.pet.seller.name : i.listing.farm.name) === name).length;

/* ---------- Items built from database rows ---------- */

export const paymentQueueItems = (escrows: HeldPayment[], sellerFeePct = 5): QueueItem[] =>
  escrows
    .filter((e) => e.state === "held")
    .map((e): QueueItem => ({
      key: `escrow:${e.orderId}`, kind: "Payment", title: e.orderId, subtitle: `${e.item} · ${e.seller}`,
      request: e.locked ? "Code locked: needs a manual decision" : "Payment held, waiting for the buyer's code",
      chip: e.locked ? { label: "Locked", tone: "danger" } : { label: "Held", tone: "info" }, stat: formatMoney(e.amount),
      alert: e.locked ? `${MAX_CODE_ATTEMPTS} wrong code attempts` : e.note, waitingDays: waiting(e.heldSince),
      details: [
        ["Order", e.orderId], ["Item", e.item], ["Buyer", e.buyer], ["Seller", e.seller],
        ["Amount held", formatMoney(e.amount)], ["Seller receives", `${formatMoney(sellerPayout(e.amount, sellerFeePct / 100))} after fee`],
        ["Held since", formatDate(e.heldSince.slice(0, 10))], ["Code attempts", `${e.failedAttempts} of ${MAX_CODE_ATTEMPTS} wrong`],
      ],
      documents: [], decisionKey: `escrow:${e.orderId}`, area: "Finance", href: "/admin/finance", refId: e.orderId,
      secret: { label: "Confirmation code" },
      actions: [
        { label: "Release payment to seller", tone: "approve", value: "Released", action: "Manually released payment", handler: "release-payment" },
        { label: "Refund buyer", tone: "danger", value: "Refunded", action: "Refunded buyer", handler: "refund-payment" },
      ],
    }));

/** Payout requests that wait for a decision. Approving does not move money; paying happens on the Finance page. */
export const payoutQueueItems = (payouts: PayoutRow[]): QueueItem[] =>
  payouts
    .filter((p) => p.status === "pending")
    .map((p): QueueItem => ({
      key: `payout:${p.id}`, kind: "Payout", title: p.code, subtitle: `${p.ownerName} · ${p.ownerKind === "vet" ? "Veterinarian" : "Seller"}`, request: "Payout request",
      chip: { label: "Payout", tone: "info" }, stat: formatMoney(p.amount), waitingDays: waiting(p.requestedAt),
      details: [["Requested by", p.ownerName], ["Role", p.ownerKind === "vet" ? "Veterinarian" : "Seller"], ["Amount", formatMoney(p.amount)], ["Requested", formatDate(p.requestedAt.slice(0, 10))]],
      documents: [], decisionKey: `payout:${p.id}`, area: "Finance", href: "/admin/finance", refId: p.id,
      actions: [
        { label: "Approve payout", tone: "approve", value: "Approved", action: "Approved payout", handler: "approve-payout" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected payout", handler: "reject-payout" },
      ],
    }));

/** Registrations by owners that are waiting for an admin to verify the animal. */
export const animalQueueItems = (animals: AnimalSummary[]): QueueItem[] =>
  animals
    .filter((a) => a.ownerType === "user" && a.verification === "Pending")
    .map((a): QueueItem => ({
      key: `animal:${a.id}`, kind: "Animal", title: a.name, subtitle: `${a.breed} · ${a.owner}`, request: "New animal registration",
      chip: { label: "Verify", tone: "warning" }, stat: a.quantity > 1 ? `${a.quantity.toLocaleString("en-US")} animals` : (a.identifierKind ?? "Animal"),
      alert: a.note, waitingDays: 0,
      details: [
        ["Animal ID", a.id], ["Animal", `${getAnimalCategory(a.categoryId)?.name ?? "Animal"}, ${a.breed}`], ["Owner", a.owner],
        [a.identifierKind ?? "Identifier", a.identifierValue ?? "None"], ["Quantity", a.quantity.toLocaleString("en-US")],
      ],
      documents: [], decisionKey: `animal:${a.id}`, area: "Animals", href: `/admin/animals/${a.id}`, refId: a.id,
      actions: [
        { label: "Verify registration", tone: "approve", value: "Verified", action: "Verified animal registration", handler: "verify-animal" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected animal registration", handler: "reject-animal" },
      ],
    }));

export const vetQueueItems = (vets: VetSummary[]): QueueItem[] =>
  vets
    .filter((v) => v.status === "pending")
    .map((v): QueueItem => ({
      key: `vet:${v.id}`, kind: "Account", title: v.name, subtitle: `Veterinarian · ${v.email}`, request: "Veterinary licence check",
      chip: { label: "Pending", tone: "warning" }, stat: "Veterinarian", waitingDays: waiting(v.joined),
      details: [
        ["Name", v.name], ["Email", v.email], ["Clinic", v.clinic ?? "Not provided"], ["Licence", v.licence ?? "Not provided"],
        ["District", v.district ?? "Not provided"], ["Registered", formatDate(v.joined)],
      ],
      documents: [], decisionKey: `vet:${v.id}`, area: "Veterinarians", href: "/admin/veterinarians", refId: v.id,
      actions: [
        { label: "Approve veterinarian", tone: "approve", value: "Active", action: "Approved veterinarian", handler: "approve-vet" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected veterinarian", handler: "reject-vet" },
      ],
    }));

/* ---------- Items still built from sample data ---------- */

/** Everything still waiting for an admin, oldest first. `fromDatabase` are the items built from database rows. */
export const buildQueue = (decisions: Record<string, string>, fromDatabase: QueueItem[] = []): QueueItem[] => {
  const items: QueueItem[] = [...fromDatabase];

  // New listings to review
  for (const l of adminListings) {
    const status = decisions[`listing:${l.id}`] ?? l.status;
    if (status !== "Pending review" && status !== "Flagged") continue;
    items.push({
      key: `listing:${l.id}`, kind: "Animal", title: l.title, subtitle: `${l.typeLabel} · ${l.seller}`, request: "New listing review",
      chip: status === "Flagged" ? { label: "Flagged", tone: "danger" } : { label: "Review", tone: "warning" }, stat: l.price,
      alert: l.flag, waitingDays: waiting(l.submitted),
      details: [["Type", l.typeLabel], ["Animal", l.kind === "Pet" ? "Pet" : "Farm animal"], ["Seller", l.seller], ["Price", l.price], ["Submitted", formatDate(l.submitted)]],
      documents: [], decisionKey: `listing:${l.id}`, area: "Listings", href: "/admin/listings",
      actions: [
        { label: "Approve listing", tone: "approve", value: "Active", action: "Approved listing" },
        { label: "Remove", tone: "danger", value: "Removed", action: "Removed listing" },
      ],
    });
  }

  // New user accounts (veterinarians are handled from the database)
  for (const u of adminUsers) {
    if (u.role === "Veterinarian" || (decisions[`user:${u.id}`] ?? u.status) !== "Pending") continue;
    items.push({
      key: `user:${u.id}`, kind: "Account", title: u.name, subtitle: `${u.role} · ${u.email}`, request: "New account verification",
      chip: { label: "Pending", tone: "warning" }, stat: u.role, waitingDays: waiting(u.joined),
      details: [["Name", u.name], ["Email", u.email], ["Role", u.role], ["Check needed", accountChecks[u.role]], ["Registered", formatDate(u.joined)]],
      documents: [], decisionKey: `user:${u.id}`, area: "Users", href: "/admin/users",
      actions: [
        { label: "Approve account", tone: "approve", value: "Active", action: "Approved account" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected account" },
      ],
    });
  }

  // Sellers applying to sell
  for (const s of adminSellers) {
    if ((decisions[`seller:${s.id}`] ?? s.status) !== "Pending") continue;
    items.push({
      key: `seller:${s.id}`, kind: "Account", title: s.name, subtitle: `${s.kind} · ${s.city}`, request: "Seller verification",
      chip: { label: "Pending", tone: "warning" }, stat: `${s.documents.length} docs`,
      alert: s.documents.length < 3 ? "Few documents submitted" : undefined, waitingDays: waiting(s.submitted),
      details: [["Type", s.kind], ["City", s.city], ["Submitted", formatDate(s.submitted)], ["Current listings", String(listingCount(s.name))]],
      documents: s.documents, decisionKey: `seller:${s.id}`, area: "Sellers", href: "/admin/sellers",
      actions: [
        { label: "Verify seller", tone: "approve", value: "Verified", action: "Verified seller" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected seller" },
      ],
    });
  }

  for (const r of adminHealthRecords) {
    if ((decisions[`record:${r.id}`] ?? r.status) !== "Pending") continue;
    items.push({
      key: `record:${r.id}`, kind: "Health record", title: r.title, subtitle: `${r.listingTitle} · ${r.farmName}`, request: `${r.kind} verification`,
      chip: { label: "Record", tone: "info" }, stat: r.kind, waitingDays: waiting(r.submitted),
      details: [["Record", r.kind], ["Issued by", r.issuer], ["Listing", r.listingTitle], ["Farm", r.farmName], ["Submitted", formatDate(r.submitted)]],
      documents: [`${r.title}.pdf`], decisionKey: `record:${r.id}`, area: "Health records", href: "/admin/health-records",
      actions: [
        { label: "Verify record", tone: "approve", value: "Verified", action: "Verified health record" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected health record" },
      ],
    });
  }

  return items.sort((a, b) => b.waitingDays - a.waitingDays);
};
