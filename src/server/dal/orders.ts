import "server-only";
import { animalCategoryEmoji } from "@/data/categories";
import { MAX_CODE_ATTEMPTS } from "@/lib/escrow";
import { validatePreferredDate } from "@/lib/farm";
import { orderRequestSchema, type ListingDeliveryOption, type OrderRequestInput, type PlaceOrderResult } from "@/lib/order-request";
import { HasuraError, asBackend, asRole } from "@/server/hasura";
import { notifyOrderDecision, notifyOrderRequested } from "@/server/notify";
import { expireUnpaidOrders } from "@/server/dal/reservations";
import { getSettings } from "@/server/dal/settings";
import { actorOf, canBuy, personalActorOf, type Session } from "@/server/session";
import type { BuyerOrder, BuyerOrderStatus, HeldPayment, Payment, PaymentState, SellerOrder, SellerOrderStatus, WalletSummary, WalletTransaction } from "@/types/orders";

/* ---------- Mapping ---------- */

interface PaymentRow {
  status: PaymentState;
  amount: number;
  failed_attempts: number;
  released_by: "buyer_code" | "admin" | null;
  note: string | null;
  held_since: string;
  deposit_percent: number;
}

const toPayment = (p: PaymentRow | null): Payment | null =>
  p && {
    state: p.status,
    amount: Number(p.amount),
    depositPercent: p.deposit_percent,
    failedAttempts: p.failed_attempts,
    locked: p.status === "held" && p.failed_attempts >= MAX_CODE_ATTEMPTS,
    releasedBy: p.released_by ?? undefined,
    note: p.note ?? undefined,
    heldSince: p.held_since,
  };

const paymentFields = "status amount failed_attempts released_by note held_since deposit_percent";

const buyerStatus = (s: string): BuyerOrderStatus => {
  if (s === "requested") return "Requested";
  if (s === "meeting_scheduled") return "Meeting scheduled";
  if (s === "delivered" || s === "completed") return "Completed";
  if (s === "cancelled") return "Cancelled";
  if (s === "declined") return "Declined";
  if (s === "expired") return "Expired";
  return "Approved";
};

const sellerStatus = (s: string): SellerOrderStatus => {
  if (s === "requested") return "Requested";
  if (s === "reserved") return "Reserved";
  if (s === "dispatched") return "Dispatched";
  if (s === "delivered" || s === "completed" || s === "disputed") return "Delivered";
  if (s === "cancelled") return "Cancelled";
  if (s === "declined") return "Declined";
  if (s === "expired") return "Expired";
  return "Confirmed";
};

/** What the buyer is told about an order, and how far along it is. */
const buyerProgress = (status: string, payable: boolean): { label: string; stage: number } => {
  switch (status) {
    case "requested": return { label: "Waiting for seller", stage: 0 };
    case "reserved": return { label: payable ? "Reserved, pay now" : "Reserved", stage: 1 };
    case "confirmed": case "dispatched": case "disputed": return { label: "Paid, in progress", stage: 2 };
    case "delivered": case "completed": return { label: "Completed", stage: 3 };
    case "cancelled": return { label: "Cancelled", stage: 0 };
    case "declined": return { label: "Declined", stage: 0 };
    case "expired": return { label: "Expired", stage: 1 };
    default: return { label: "Approved", stage: 1 };
  }
};
/* ---------- Buyer ---------- */

export const getBuyerOrders = async (session: Session): Promise<BuyerOrder[]> => {
  if (!canBuy(session)) return [];
  await expireUnpaidOrders();
  const { reservationPayHours } = await getSettings();
  const data = await asRole<{
    orders: {
      order_number: string; kind: string; quantity: number; total_amount: number; status: string; created_at: string; reserved_at: string | null;
      animal: { public_id: string } | null;
      listing: { title: string; category: { slug: string } };
      seller: { name: string };
      escrow_payment: PaymentRow | null;
    }[];
  }>(
    personalActorOf(session),
    `query($me: uuid!) { orders(where: { buyer_id: { _eq: $me } }, order_by: { created_at: desc }) {
        order_number kind quantity total_amount status created_at reserved_at
        animal { public_id }
        listing { title category { slug } }
        seller { name }
        escrow_payment { ${paymentFields} }
    } }`,
    { me: session.userId },
  );
  // What eFarm kept when the buyer cancelled a paid order. The payment records are not readable by the buyer role, so this reads them on the server.
  const fees = await asBackend<{ payment_attempts: { cancel_fee: string | number; order: { order_number: string } | null }[] }>(
    `query($me: uuid!) { payment_attempts(where: { payer_user_id: { _eq: $me }, order_id: { _is_null: false }, cancel_fee: { _gt: 0 } }) { cancel_fee order { order_number } } }`,
    { me: session.userId },
  );
  const kept = new Map<string, number>();
  for (const f of fees.payment_attempts) if (f.order) kept.set(f.order.order_number, (kept.get(f.order.order_number) ?? 0) + Number(f.cancel_fee));

  return data.orders.map((o) => {
    const payable = o.status === "reserved" && !o.escrow_payment && Number(o.total_amount) > 0;
    const progress = buyerProgress(o.status, payable);
    return {
    id: o.order_number,
    title: o.quantity > 1 ? `${o.listing.title} (${o.quantity})` : o.listing.title,
    emoji: animalCategoryEmoji(o.listing.category.slug),
    type: o.kind === "adoption" ? "Adoption" : "Purchase",
    seller: o.seller.name,
    amount: o.kind === "adoption" && Number(o.total_amount) === 0 ? undefined : Number(o.total_amount),
    status: buyerStatus(o.status),
    label: progress.label,
    stage: progress.stage,
    date: o.created_at.slice(0, 10),
    payment: toPayment(o.escrow_payment),
    cancelFee: kept.get(o.order_number),
    payable,
    payBy: payable && reservationPayHours > 0 && o.reserved_at ? new Date(Date.parse(o.reserved_at) + reservationPayHours * 3_600_000).toISOString() : undefined,
    animalId: o.animal?.public_id,
    };
  });
};

/* ---------- Seller ---------- */

export const getSellerOrders = async (session: Session): Promise<SellerOrder[]> => {
  if (session.role !== "seller") return [];
  await expireUnpaidOrders();
  const data = await asRole<{
    orders: {
      order_number: string; kind: SellerOrder["kind"]; quantity: number; unit_price: number; delivery_method: SellerOrder["delivery"];
      delivery_fee: number; deposit_percent: number | null; preferred_date: string | null; status: string; created_at: string;
      listing: { id: string; title: string };
      buyer: { full_name: string };
      escrow_payment: PaymentRow | null;
    }[];
  }>(
    actorOf(session),
    `query($me: uuid!) { orders(where: { seller: { user_id: { _eq: $me } } }, order_by: { created_at: desc }) {
        order_number kind quantity unit_price delivery_method delivery_fee deposit_percent preferred_date status created_at
        listing { id title }
        buyer { full_name }
        escrow_payment { ${paymentFields} }
    } }`,
    { me: session.userId },
  );
  return data.orders.map((o) => ({
    id: o.order_number,
    date: o.created_at.slice(0, 10),
    kind: o.kind,
    listingId: o.listing.id,
    listingTitle: o.listing.title,
    buyer: o.buyer.full_name,
    quantity: o.quantity,
    unitPrice: Number(o.unit_price),
    delivery: o.delivery_method,
    deliveryFee: Number(o.delivery_fee),
    depositPercent: o.deposit_percent ?? undefined,
    preferredDate: o.preferred_date ?? undefined,
    status: sellerStatus(o.status),
    payment: toPayment(o.escrow_payment),
  }));
};

interface EscrowListRow extends PaymentRow {
  order: { order_number: string; total_amount: string | number; listing: { title: string }; buyer: { full_name: string }; seller: { name: string }; quantity: number };
}

const toHeld = (e: EscrowListRow): HeldPayment => ({
  orderId: e.order.order_number,
  item: e.order.quantity > 1 ? `${e.order.listing.title}, ${e.order.quantity}` : e.order.listing.title,
  buyer: e.order.buyer.full_name,
  seller: e.order.seller.name,
  amount: Number(e.amount),
  depositPercent: e.deposit_percent,
  balanceDue: Math.max(0, Number(e.order.total_amount) - Number(e.amount)),
  state: e.status,
  failedAttempts: e.failed_attempts,
  locked: e.status === "held" && e.failed_attempts >= MAX_CODE_ATTEMPTS,
  releasedBy: e.released_by ?? undefined,
  note: e.note ?? undefined,
  heldSince: e.held_since,
});

const escrowListFields = `${paymentFields} order { order_number quantity total_amount listing { title } buyer { full_name } seller { name } }`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const getSellerWallet = async (session: Session): Promise<WalletSummary> => {
  const empty: WalletSummary = { available: 0, pending: 0, earned: 0, paidOut: 0, fees: 0, monthly: [], transactions: [], held: [] };
  if (session.role !== "seller") return empty;

  const data = await asRole<{
    seller_wallet_balances: { available_balance: number; pending_balance: number; total_earned: number; total_paid_out: number; total_fees: number }[];
    wallet_transactions: { id: string; type: WalletTransaction["type"]; amount: number; status: WalletTransaction["status"]; description: string; counterparty: string | null; created_at: string }[];
    escrow_payments: EscrowListRow[];
  }>(
    actorOf(session),
    `{ seller_wallet_balances { available_balance pending_balance total_earned total_paid_out total_fees }
       wallet_transactions(order_by: { created_at: desc }) { id type amount status description counterparty created_at }
       escrow_payments(order_by: { held_since: desc }) { ${escrowListFields} } }`,
  );

  const b = data.seller_wallet_balances[0];
  const transactions: WalletTransaction[] = data.wallet_transactions.map((t) => ({
    id: t.id, date: t.created_at.slice(0, 10), description: t.description, counterparty: t.counterparty ?? undefined, type: t.type, amount: Number(t.amount), status: t.status,
  }));

  // Sales per month for the last six months, including empty ones.
  const now = new Date();
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1));
    const key = d.toISOString().slice(0, 7);
    const amount = transactions.filter((t) => t.type === "sale" && t.status === "completed" && t.date.startsWith(key)).reduce((n, t) => n + t.amount, 0);
    return { month: MONTHS[d.getUTCMonth()], amount };
  });

  return {
    available: Number(b?.available_balance ?? 0),
    pending: Number(b?.pending_balance ?? 0),
    earned: Number(b?.total_earned ?? 0),
    paidOut: Number(b?.total_paid_out ?? 0),
    fees: Number(b?.total_fees ?? 0),
    monthly,
    transactions,
    held: data.escrow_payments.map(toHeld),
  };
};

export type DecideResult = "done" | "not-actionable" | "not-enough-stock" | "already-reserved";

/** A seller reserves or declines an order that is waiting for them. */
export const decideOrder = async (session: Session, orderNumber: string, decision: "reserve" | "decline"): Promise<DecideResult> => {
  if (session.role !== "seller") return "not-actionable";
  try {
    await asBackend(
      `mutation($n: String!, $me: uuid!, $d: String!) { decide_order(args: { p_order_number: $n, p_seller_user: $me, p_decision: $d }) { id status } }`,
      { n: orderNumber, me: session.userId, d: decision },
    );
    notifyOrderDecision(orderNumber, decision, (await getSettings()).reservationPayHours);
    return "done";
  } catch (error) {
    if (error instanceof HasuraError && /not_enough_stock/.test(error.message)) return "not-enough-stock";
    if (error instanceof HasuraError && /already_reserved/.test(error.message)) return "already-reserved";
    if (error instanceof HasuraError && /order_not_actionable/.test(error.message)) return "not-actionable";
    throw error;
  }
};

/* ---------- Placing an order ---------- */

interface ListingForOrder {
  id: string;
  seller_id: string;
  status: string;
  purpose: "sale" | "adoption";
  listing_type: "individual" | "batch" | "upcoming";
  unit_price: string | number | null;
  min_order: number;
  stock_available: number;
  expected_quantity: number | null;
  preordered_quantity: number;
  deposit_percent: number | null;
  expected_date: string | null;
  seller: { user_id: string };
  listing_delivery_options: { method: "platform" | "seller" | "pickup"; enabled: boolean; fee: string | number; lead_time_days: number }[];
}

/** The ways a listing can be received, with their fees, for the request form. */
export const getListingDeliveryOptions = async (listingId: string): Promise<ListingDeliveryOption[]> => {
  if (!/^[0-9a-f-]{36}$/i.test(listingId)) return [];
  const data = await asBackend<{ listings_by_pk: { listing_delivery_options: { method: ListingDeliveryOption["method"]; enabled: boolean; fee: string | number; lead_time_days: number }[] } | null }>(
    `query($id: uuid!) { listings_by_pk(id: $id) { listing_delivery_options(where: { enabled: { _eq: true } }) { method enabled fee lead_time_days } } }`,
    { id: listingId },
  );
  return (data.listings_by_pk?.listing_delivery_options ?? []).map((o) => ({ method: o.method, fee: Number(o.fee), leadTimeDays: o.lead_time_days }));
};

/**
 * A buyer asks for an animal. Everything that decides the price comes from the database, never from the request.
 * The order starts as "requested". The seller reserves it, and only then can the buyer pay.
 */
export const placeOrder = async (session: Session | null, raw: unknown): Promise<PlaceOrderResult> => {
  if (!session) return { ok: false, error: "Sign in to request an animal.", signIn: true };
  if (!canBuy(session)) return { ok: false, error: "Only buyer and seller accounts can request animals." };

  const parsed = orderRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: issue.path[0] as keyof OrderRequestInput };
  }
  const input = parsed.data;

  await expireUnpaidOrders();
  const data = await asBackend<{ listings_by_pk: ListingForOrder | null; open: { aggregate: { count: number } }; held: { aggregate: { count: number } } }>(
    `query($id: uuid!, $me: uuid!) {
      listings_by_pk(id: $id) {
        id seller_id status purpose listing_type unit_price min_order stock_available expected_quantity preordered_quantity deposit_percent expected_date
        seller { user_id }
        listing_delivery_options { method enabled fee lead_time_days }
      }
      open: orders_aggregate(where: { buyer_id: { _eq: $me }, listing_id: { _eq: $id }, status: { _in: ["requested", "reserved", "confirmed"] } }) { aggregate { count } }
      held: orders_aggregate(where: { listing_id: { _eq: $id }, status: { _in: ["reserved", "confirmed", "dispatched", "delivered"] } }) { aggregate { count } }
    }`,
    { id: input.listingId, me: session.userId },
  );
  const l = data.listings_by_pk;
  if (!l || l.status !== "active") return { ok: false, error: "This listing is no longer available." };
  if (l.seller.user_id === session.userId) return { ok: false, error: "You cannot order your own listing." };
  if (data.open.aggregate.count > 0) return { ok: false, error: "You already have an open request for this listing. Find it in your orders." };
  if (l.listing_type === "individual" && data.held.aggregate.count > 0) return { ok: false, error: "This animal has just been reserved by another buyer. If they do not pay in time it will be available again." };

  const min = l.listing_type === "individual" ? 1 : l.min_order;
  const max = l.listing_type === "individual" ? 1 : l.listing_type === "batch" ? l.stock_available : Math.max(0, (l.expected_quantity ?? 0) - l.preordered_quantity);
  if (max < min) return { ok: false, error: "This listing is sold out.", field: "quantity" };
  if (input.quantity < min) return { ok: false, error: `The minimum order is ${min.toLocaleString("en-US")}.`, field: "quantity" };
  if (input.quantity > max) return { ok: false, error: `Only ${max.toLocaleString("en-US")} ${l.listing_type === "upcoming" ? "left to pre-order" : "available"}.`, field: "quantity" };
  if (l.listing_type === "individual" && input.quantity !== 1) return { ok: false, error: "This is a single animal.", field: "quantity" };

  const option = l.listing_delivery_options.find((o) => o.method === input.delivery && o.enabled);
  if (!option) return { ok: false, error: "Choose one of the delivery options the seller offers.", field: "delivery" };
  if (input.delivery !== "pickup" && input.district.length < 2) return { ok: false, error: "Enter your delivery district.", field: "district" };

  if (input.preferredDate) {
    const problem = validatePreferredDate(input.preferredDate, { leadDays: option.lead_time_days, notBefore: l.listing_type === "upcoming" ? l.expected_date ?? undefined : undefined });
    if (problem) return { ok: false, error: problem, field: "preferredDate" };
  }

  const unitPrice = Number(l.unit_price ?? 0);
  const total = Math.round((unitPrice * input.quantity + Number(option.fee)) * 100) / 100;
  if (!(total > 0)) return { ok: false, error: "Free adoptions are arranged with the seller directly for now. Use Contact seller." };

  const created = await asBackend<{ insert_orders_one: { order_number: string } }>(
    `mutation($o: orders_insert_input!) { insert_orders_one(object: $o) { order_number } }`,
    {
      o: {
        listing_id: l.id,
        buyer_id: session.userId,
        seller_id: l.seller_id,
        kind: l.purpose === "adoption" ? "adoption" : l.listing_type === "upcoming" ? "preorder" : "order",
        quantity: input.quantity,
        unit_price: unitPrice,
        delivery_method: input.delivery,
        delivery_fee: Number(option.fee),
        deposit_percent: l.listing_type === "upcoming" ? l.deposit_percent : null,
        preferred_date: input.preferredDate || null,
        delivery_notes: input.delivery === "pickup" ? null : `Deliver to: ${input.district}`,
        status: "requested",
      },
    },
  );
  notifyOrderRequested(created.insert_orders_one.order_number);
  return { ok: true, orderNumber: created.insert_orders_one.order_number };
};

/* ---------- Admin ---------- */

/** Every payment held for an order, newest first. Never includes a code. */
export const listEscrows = async (session: Session): Promise<HeldPayment[]> => {
  if (session.role !== "admin") return [];
  const data = await asRole<{ escrow_payments: EscrowListRow[] }>(
    actorOf(session),
    `{ escrow_payments(order_by: { held_since: desc }) { ${escrowListFields} } }`,
  );
  return data.escrow_payments.map(toHeld);
};
