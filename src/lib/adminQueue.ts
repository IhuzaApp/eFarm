import { accountChecks, adminAnimalRegistrations, adminHealthRecords, adminListings, adminOrders, adminPayouts, adminSellers, adminUsers } from "@/data/admin";
import { getAnimalCategory } from "@/data/categories";
import { MAX_CODE_ATTEMPTS, escrowRecords, formatCode, sellerPayout } from "@/data/escrow";
import { registryIdFor } from "@/data/registry";
import { daysUntil, formatDate } from "@/lib/farm";
import { marketItems } from "@/lib/market";
import { formatMoney } from "@/lib/utils";

/**
 * What waits for an admin:
 * - Payment: money held for an order until the buyer's confirmation code is entered (admin can release it manually)
 * - Order: purchases, adoptions, batch orders and pre-orders that are queued for approval
 * - Animal: newly registered animals that need verifying, and new listings to review
 * - Account: new user and seller accounts that need verifying
 */
export type QueueKind = "Payment" | "Order" | "Animal" | "Account" | "Health record" | "Payout" | "Dispute";
export type QueueTone = "success" | "warning" | "danger" | "info" | "neutral";

export interface QueueAction {
  label: string;
  tone: "approve" | "danger" | "neutral";
  /** Value stored as the decision. */
  value: string;
  /** Audit log wording. */
  action: string;
  /** Escrow actions go through the payment store so the seller's wallet and the animal's owner update too. */
  handler?: "release" | "refund";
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
  /** A value hidden until an admin reveals it. Each reveal is recorded in the audit log. */
  secret?: { label: string; value: string };
  /** The order an escrow item belongs to. */
  orderId?: string;
}

export const queueKinds: QueueKind[] = ["Payment", "Order", "Animal", "Account", "Health record", "Payout", "Dispute"];

const waiting = (iso: string): number => Math.max(0, -daysUntil(iso));

const listingCount = (name: string): number =>
  marketItems.filter((i) => (i.kind === "pet" ? i.pet.seller.name : i.listing.farm.name) === name).length;

/** Everything still waiting for an admin, oldest first, given this session's decisions. */
export const buildQueue = (decisions: Record<string, string>, attempts: Record<string, number> = {}): QueueItem[] => {
  const items: QueueItem[] = [];

  // Payments held in escrow until the buyer's confirmation code is entered
  for (const e of escrowRecords) {
    if ((decisions[`escrow:${e.orderId}`] ?? e.status) !== "Held") continue;
    const tries = attempts[e.orderId] ?? 0;
    const locked = tries >= MAX_CODE_ATTEMPTS;
    items.push({
      key: `escrow:${e.orderId}`, kind: "Payment", title: e.orderId, subtitle: `${e.item} · ${e.seller}`,
      request: locked ? "Code locked: needs a manual decision" : "Payment held, waiting for the buyer's code",
      chip: locked ? { label: "Locked", tone: "danger" } : { label: "Held", tone: "info" }, stat: formatMoney(e.amount),
      alert: locked ? `${MAX_CODE_ATTEMPTS} wrong code attempts` : e.note, waitingDays: Math.max(0, -daysUntil(e.heldSince)),
      details: [
        ["Order", e.orderId], ["Item", e.item], ["Buyer", e.buyer], ["Seller", e.seller],
        ["Amount held", formatMoney(e.amount)], ["Seller receives", `${formatMoney(sellerPayout(e.amount))} after fee`],
        ["Held since", formatDate(e.heldSince)], ["Code attempts", `${tries} of ${MAX_CODE_ATTEMPTS} used`],
      ],
      documents: [], decisionKey: `escrow:${e.orderId}`, area: "Finance", href: "/admin/finance", orderId: e.orderId,
      secret: { label: "Confirmation code", value: formatCode(e.code) },
      actions: [
        { label: "Release payment to seller", tone: "approve", value: "Released", action: "Manually released payment", handler: "release" },
        { label: "Refund buyer", tone: "danger", value: "Refunded", action: "Refunded buyer", handler: "refund" },
      ],
    });
  }

  // Orders waiting for approval
  for (const o of adminOrders) {
    if (o.status !== "Requested" || decisions[`orderq:${o.id}`]) continue;
    const isPreorder = o.item.includes("(pre-order)");
    items.push({
      key: `orderq:${o.id}`, kind: "Order", title: o.id, subtitle: o.item, request: isPreorder ? "Pre-order waiting for approval" : "Order waiting for approval",
      chip: { label: "Waiting", tone: "info" }, stat: o.total, waitingDays: waiting(o.date),
      details: [["Item", o.item], ["Buyer", o.buyer], ["Seller", o.seller], ["Quantity", o.quantity.toLocaleString("en-US")], ["Total", o.total], ["Ordered", formatDate(o.date)]],
      documents: [], decisionKey: `orderq:${o.id}`, area: "Orders", href: "/admin/orders",
      actions: [
        { label: "Approve order", tone: "approve", value: "Approved", action: "Approved order" },
        { label: "Decline", tone: "danger", value: "Declined", action: "Declined order" },
      ],
    });
  }

  // New animals registered by owners
  for (const r of adminAnimalRegistrations) {
    if ((decisions[`animal:${r.id}`] ?? r.status) !== "Pending") continue;
    items.push({
      key: `animal:${r.id}`, kind: "Animal", title: r.name, subtitle: `${r.breed} · ${r.owner}`, request: "New animal registration",
      chip: { label: "Verify", tone: "warning" }, stat: r.quantity > 1 ? `${r.quantity.toLocaleString("en-US")} animals` : r.identifierKind,
      alert: r.note, waitingDays: waiting(r.submitted),
      details: [["Animal ID", registryIdFor("registration", r.id) ?? "Not assigned"], ["Animal", `${getAnimalCategory(r.categoryId)?.name ?? "Animal"}, ${r.breed}`], ["Owner", r.owner], [r.identifierKind, r.identifier], ["Quantity", r.quantity.toLocaleString("en-US")], ["Submitted", formatDate(r.submitted)]],
      documents: r.documents, decisionKey: `animal:${r.id}`, area: "Animals", href: "/admin/animals",
      actions: [
        { label: "Verify registration", tone: "approve", value: "Verified", action: "Verified animal registration" },
        { label: "Reject", tone: "danger", value: "Rejected", action: "Rejected animal registration" },
      ],
    });
  }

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

  // New user accounts
  for (const u of adminUsers) {
    if ((decisions[`user:${u.id}`] ?? u.status) !== "Pending") continue;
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

  for (const p of adminPayouts) {
    if ((decisions[`payout:${p.id}`] ?? p.status) !== "Pending") continue;
    items.push({
      key: `payout:${p.id}`, kind: "Payout", title: p.id, subtitle: p.seller, request: "Payout request",
      chip: { label: "Payout", tone: "info" }, stat: formatMoney(p.amount), waitingDays: waiting(p.requested),
      details: [["Seller", p.seller], ["Amount", formatMoney(p.amount)], ["Requested", formatDate(p.requested)]],
      documents: [], decisionKey: `payout:${p.id}`, area: "Finance", href: "/admin/finance",
      actions: [{ label: "Approve payout", tone: "approve", value: "Approved", action: "Approved payout" }],
    });
  }

  for (const o of adminOrders) {
    const decision = decisions[`order:${o.id}`];
    if (!(decision === "Disputed" || (o.dispute && decision !== "Resolved"))) continue;
    items.push({
      key: `order:${o.id}`, kind: "Dispute", title: o.id, subtitle: o.item, request: `${o.buyer} and ${o.seller}`,
      chip: { label: "Dispute", tone: "danger" }, stat: o.total,
      alert: o.dispute ?? "Marked as disputed by an admin", waitingDays: waiting(o.date),
      details: [["Item", o.item], ["Buyer", o.buyer], ["Seller", o.seller], ["Total", o.total], ["Ordered", formatDate(o.date)]],
      documents: [], decisionKey: `order:${o.id}`, area: "Orders", href: "/admin/orders",
      actions: [{ label: "Mark resolved", tone: "approve", value: "Resolved", action: "Resolved order dispute" }],
    });
  }

  return items.sort((a, b) => b.waitingDays - a.waitingDays);
};
