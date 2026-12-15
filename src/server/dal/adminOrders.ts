import "server-only";
import { asRole } from "@/server/hasura";
import { actorOf, type Session } from "@/server/session";
import { orderStatusLabel, orderStatusTone, type AdminOrderDetail, type AdminOrderRow, type OrderDetailResult, type TimelineEvent } from "@/lib/adminOrders";
import { formatMoney } from "@/lib/utils";

/** Everything here is for administrators only. Each function checks the role before it asks the database. */

const kindLabel = { order: "Order", preorder: "Pre-order", adoption: "Adoption" } as const;

/* ---------- The list ---------- */

interface ListRow {
  order_number: string;
  kind: AdminOrderRow["kind"];
  status: string;
  quantity: number;
  total_amount: string | number;
  created_at: string;
  dispute_note: string | null;
  listing: { title: string };
  buyer: { full_name: string };
  seller: { name: string };
  escrow_payment: { status: "held" | "released" | "refunded" } | null;
}

export const listAdminOrders = async (session: Session): Promise<AdminOrderRow[]> => {
  if (session.role !== "admin") return [];
  const data = await asRole<{ orders: ListRow[] }>(
    actorOf(session),
    `{ orders(order_by: { created_at: desc }, limit: 500) {
        order_number kind status quantity total_amount created_at dispute_note
        listing { title } buyer { full_name } seller { name } escrow_payment { status }
    } }`,
  );
  return data.orders.map((o) => ({
    number: o.order_number,
    kind: o.kind,
    status: o.status,
    item: o.listing.title,
    buyer: o.buyer.full_name,
    seller: o.seller.name,
    quantity: o.quantity,
    total: Number(o.total_amount),
    placedAt: o.created_at,
    disputed: o.status === "disputed" || Boolean(o.dispute_note),
    payment: o.escrow_payment?.status,
  }));
};

/* ---------- One order, with what happened to it ---------- */

interface DetailRow {
  order_number: string;
  kind: AdminOrderRow["kind"];
  status: string;
  quantity: number;
  unit_price: string | number;
  delivery_fee: string | number;
  total_amount: string | number;
  deposit_percent: number | null;
  delivery_method: string;
  preferred_date: string | null;
  delivery_notes: string | null;
  dispute_note: string | null;
  created_at: string;
  updated_at: string;
  listing: { title: string; listing_type: string };
  buyer: { full_name: string; email: string; phone: string | null; city: string | null };
  seller: { name: string; kind: string; city: string | null; district: string | null; user: { full_name: string; email: string; phone: string | null } | null };
  animal: { public_id: string; name: string } | null;
  escrow_payment: {
    status: "held" | "released" | "refunded";
    amount: string | number;
    released_by: "buyer_code" | "admin" | null;
    failed_attempts: number;
    note: string | null;
    held_since: string;
    resolved_at: string | null;
  } | null;
  wallet_transactions: { type: string; amount: string | number; status: string; description: string; created_at: string }[];
  animal_ownership_history: { from_party: string; to_party: string; quantity: number; verified: boolean; transferred_at: string }[];
}

const money = (n: number): string => formatMoney(n);
const deliveryText = { platform: "Platform-arranged delivery", seller: "Seller delivers", pickup: "Buyer collects" } as Record<string, string>;

/** The payment steps that already appear in the timeline from the payment itself. Their audit entries only add who did it. */
const coveredByPayment = /^(Payment released|Manually released|Refunded buyer)/;

export const getAdminOrderDetail = async (session: Session, number: string): Promise<OrderDetailResult> => {
  if (session.role !== "admin" || !/^[A-Z]{2,3}-\d{3,6}$/.test(number)) return { ok: false };

  const data = await asRole<{
    orders: DetailRow[];
    audit_log: { actor_name: string; action: string; created_at: string }[];
  }>(
    actorOf(session),
    `query($n: String!, $like: String!) {
      orders(where: { order_number: { _eq: $n } }, limit: 1) {
        order_number kind status quantity unit_price delivery_fee total_amount deposit_percent delivery_method preferred_date delivery_notes dispute_note created_at updated_at
        listing { title listing_type }
        buyer { full_name email phone city }
        seller { name kind city district user { full_name email phone } }
        animal { public_id name }
        escrow_payment { status amount released_by failed_attempts note held_since resolved_at }
        wallet_transactions(order_by: { created_at: asc }) { type amount status description created_at }
        animal_ownership_history(order_by: { transferred_at: asc }) { from_party to_party quantity verified transferred_at }
      }
      audit_log(where: { target: { _like: $like } }, order_by: { created_at: asc }, limit: 100) { actor_name action created_at }
    }`,
    { n: number, like: `${number}%` },
  );
  const o = data.orders[0];
  if (!o) return { ok: false };

  const pay = o.escrow_payment;
  const audits = data.audit_log;
  const events: TimelineEvent[] = [];

  events.push({ at: o.created_at, title: `${kindLabel[o.kind]} placed`, detail: `${o.buyer.full_name} asked ${o.seller.name} for ${o.quantity.toLocaleString("en-US")} × ${o.listing.title}`, tone: "info" });

  if (pay) {
    events.push({ at: pay.held_since, title: "Payment held in escrow", detail: `${money(Number(pay.amount))} is held until the buyer confirms the animals arrived`, tone: "info" });
  }

  // Seller and delivery steps are not logged one by one, so the order's latest status is shown with the time it last changed.
  if (o.status !== "requested") {
    events.push({ at: o.updated_at, title: `Order is now ${orderStatusLabel(o.status).toLowerCase()}`, tone: orderStatusTone(o.status) });
  }

  if (pay && pay.status !== "held" && pay.resolved_at) {
    const released = audits.find((a) => /^(Payment released|Manually released)/.test(a.action));
    const refunded = audits.find((a) => /^Refunded buyer/.test(a.action));
    if (pay.status === "released") {
      events.push({
        at: pay.resolved_at,
        title: "Payment released to the seller",
        detail: pay.released_by === "admin" ? `Released by an admin${released ? `, ${released.actor_name}` : ""}` : "The buyer gave the confirmation code",
        tone: "success",
      });
    } else {
      events.push({ at: pay.resolved_at, title: "Payment refunded to the buyer", detail: refunded ? `By ${refunded.actor_name}` : undefined, tone: "neutral" });
    }
  }

  for (const w of o.wallet_transactions) {
    const amount = Number(w.amount);
    events.push({
      at: w.created_at,
      title: w.type === "sale" ? "Seller wallet credited" : w.type === "fee" ? "Platform fee taken" : w.type === "refund" ? "Wallet refund" : "Wallet entry",
      detail: `${amount < 0 ? "-" : ""}${money(Math.abs(amount))}${w.status !== "completed" ? ` (${w.status})` : ""}`,
      tone: w.type === "fee" ? "warning" : "success",
    });
  }

  for (const h of o.animal_ownership_history) {
    events.push({
      at: h.transferred_at,
      title: "Ownership transferred",
      detail: `${h.from_party} to ${h.to_party}${h.quantity > 1 ? `, ${h.quantity.toLocaleString("en-US")} animals` : ""}${h.verified ? ", verified" : ""}`,
      tone: "success",
    });
  }

  for (const a of audits) {
    if (coveredByPayment.test(a.action)) continue;
    events.push({ at: a.created_at, title: a.action, detail: `By ${a.actor_name}`, tone: "neutral" });
  }

  // Oldest first. Events at the same moment keep the order they were added in.
  const timeline = events.map((e, i) => ({ e, i })).sort((a, b) => a.e.at.localeCompare(b.e.at) || a.i - b.i).map(({ e }) => e);

  const detail: AdminOrderDetail = {
    number: o.order_number,
    kind: o.kind,
    status: o.status,
    item: o.listing.title,
    itemType: o.listing.listing_type,
    quantity: o.quantity,
    unitPrice: Number(o.unit_price),
    deliveryFee: Number(o.delivery_fee),
    total: Number(o.total_amount),
    depositPercent: o.deposit_percent ?? undefined,
    deliveryMethod: deliveryText[o.delivery_method] ?? o.delivery_method,
    preferredDate: o.preferred_date ?? undefined,
    deliveryNotes: o.delivery_notes ?? undefined,
    disputeNote: o.dispute_note ?? undefined,
    placedAt: o.created_at,
    updatedAt: o.updated_at,
    buyer: { name: o.buyer.full_name, email: o.buyer.email, phone: o.buyer.phone ?? undefined, city: o.buyer.city ?? undefined },
    seller: {
      name: o.seller.name,
      kind: o.seller.kind,
      place: [o.seller.district, o.seller.city].filter(Boolean).join(", ") || undefined,
      contact: o.seller.user ? { name: o.seller.user.full_name, email: o.seller.user.email, phone: o.seller.user.phone ?? undefined } : undefined,
    },
    animal: o.animal ? { id: o.animal.public_id, name: o.animal.name } : undefined,
    payment: pay
      ? {
          state: pay.status,
          amount: Number(pay.amount),
          heldSince: pay.held_since,
          resolvedAt: pay.resolved_at ?? undefined,
          releasedBy: pay.released_by ?? undefined,
          failedAttempts: pay.failed_attempts,
          note: pay.note ?? undefined,
        }
      : undefined,
    timeline,
  };
  return { ok: true, order: detail };
};
