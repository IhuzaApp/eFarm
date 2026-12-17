import type { PayoutRow } from "@/lib/finance";
import { getAnimalCategory } from "@/data/categories";
import { MAX_CODE_ATTEMPTS, sellerPayout } from "@/lib/escrow";
import { daysUntil, formatDate } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import type { HeldPayment } from "@/types/orders";
import type { AdminListingRow, AdminRecordRow, AdminSellerRow } from "@/types/adminData";
import type { AnimalSummary, VetSummary } from "@/types/registry";

/**
 * What waits for an admin:
 * - Payment: money held for an order until the buyer's confirmation code is entered (an admin can release it by hand)
 * - Payout: requests from sellers and vets to be paid
 * - Animal: newly registered animals that need verifying, and new listings to review
 * - Account: new user, seller and veterinarian accounts that need verifying
 *
 * Everything here comes from the database, and every action goes through a server action that checks the admin and writes the audit log.
 */
export type QueueKind = "Payment" | "Animal" | "Account" | "Health record" | "Payout";
export type QueueTone = "success" | "warning" | "danger" | "info" | "neutral";

/** Every action goes through a server action named here. */
export type QueueHandler =
  | "release-payment" | "refund-payment" | "approve-payout" | "reject-payout"
  | "verify-animal" | "reject-animal" | "approve-vet" | "reject-vet"
  | "verify-seller" | "reject-seller" | "approve-listing" | "remove-listing" | "verify-record" | "reject-record";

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

/** Animals offered for sale that are waiting for an admin to verify them. Verifying one puts it in the marketplace. */
export const animalQueueItems = (animals: AnimalSummary[]): QueueItem[] =>
  animals
    .filter((a) => a.verification === "Pending" && a.status === "For sale")
    .map((a): QueueItem => ({
      key: `animal:${a.id}`, kind: "Animal", title: a.name, subtitle: `${a.breed} · ${a.owner}`, request: "Animal offered for sale",
      chip: { label: "Verify", tone: "warning" }, stat: a.quantity > 1 ? `${a.quantity.toLocaleString("en-US")} animals` : (a.identifierKind ?? "Animal"),
      alert: a.note, waitingDays: 0,
      details: [
        ["Animal ID", a.id], ["Animal", `${getAnimalCategory(a.categoryId)?.name ?? "Animal"}, ${a.breed}`], ["Seller", a.owner],
        [a.identifierKind ?? "Identifier", a.identifierValue ?? "None"], ["Quantity", a.quantity.toLocaleString("en-US")],
      ],
      documents: [], decisionKey: `animal:${a.id}`, area: "Animals", href: `/admin/animals/${a.id}`, refId: a.id,
      actions: [
        { label: "Verify and list", tone: "approve", value: "Verified", action: "Verified animal for sale", handler: "verify-animal" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected animal for sale", handler: "reject-animal" },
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

export const sellerQueueItems = (sellers: AdminSellerRow[]): QueueItem[] =>
  sellers
    .filter((s) => s.status === "pending")
    .map((s): QueueItem => ({
      key: `seller:${s.id}`, kind: "Account", title: s.name, subtitle: `${s.kind} · ${s.city || "No city"}`, request: "Seller verification",
      chip: { label: "Pending", tone: "warning" }, stat: "Seller", waitingDays: waiting(s.submitted),
      details: [["Type", s.kind], ["Email", s.email], ["City", s.city || "Not given"], ["Joined", formatDate(s.submitted.slice(0, 10))], ["Current listings", String(s.listings)]],
      documents: [], decisionKey: `seller:${s.id}`, area: "Sellers", href: "/admin/sellers", refId: s.id,
      actions: [
        { label: "Verify seller", tone: "approve", value: "Verified", action: "Verified seller", handler: "verify-seller" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected seller", handler: "reject-seller" },
      ],
    }));

export const listingQueueItems = (listings: AdminListingRow[]): QueueItem[] =>
  listings
    .filter((l) => l.status === "pending_review" || l.status === "flagged")
    .map((l): QueueItem => ({
      key: `listing:${l.id}`, kind: "Animal", title: l.title, subtitle: `${l.typeLabel} · ${l.seller}`, request: l.status === "flagged" ? "Flagged listing" : "New listing review",
      chip: l.status === "flagged" ? { label: "Flagged", tone: "danger" } : { label: "Review", tone: "warning" }, stat: l.price,
      alert: l.flag, waitingDays: waiting(l.submitted),
      details: [["Type", l.typeLabel], ["Animal", l.isPet ? "Pet" : "Farm animal"], ["Seller", l.seller], ["Price", l.price], ["Listed", formatDate(l.submitted.slice(0, 10))]],
      documents: [], decisionKey: `listing:${l.id}`, area: "Listings", href: "/admin/listings", refId: l.id,
      actions: [
        { label: "Approve listing", tone: "approve", value: "Active", action: "Approved listing", handler: "approve-listing" },
        { label: "Remove", tone: "danger", value: "Removed", action: "Removed listing", handler: "remove-listing" },
      ],
    }));

/** Health records waiting for a check. Only the first few are listed here, the rest are on the Health records page. */
export const recordQueueItems = (records: AdminRecordRow[]): QueueItem[] =>
  records
    .filter((r) => r.status === "Pending")
    .slice(0, 25)
    .map((r): QueueItem => ({
      key: `record:${r.source}:${r.id}`, kind: "Health record", title: r.title, subtitle: `${r.animalName} · ${r.owner}`, request: `${r.kindLabel} verification`,
      chip: { label: "Record", tone: "info" }, stat: r.kindLabel, waitingDays: waiting(r.submitted),
      details: [["Record", r.kindLabel], ["Entered by", r.issuer], ["Animal", `${r.animalName} (${r.animalId})`], ["Owner", r.owner], ["Date", formatDate(r.submitted.slice(0, 10))]],
      documents: [], decisionKey: `record:${r.source}:${r.id}`, area: "Health records", href: "/admin/health-records", refId: `${r.source}:${r.id}`,
      actions: [
        { label: "Verify record", tone: "approve", value: "Verified", action: "Verified health record", handler: "verify-record" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected health record", handler: "reject-record" },
      ],
    }));

/** Everything waiting for an admin, oldest first. */
export const buildQueue = (items: QueueItem[]): QueueItem[] => [...items].sort((a, b) => b.waitingDays - a.waitingDays);