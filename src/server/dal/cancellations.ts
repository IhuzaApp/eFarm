import "server-only";
import { cancelBookingDecision, cancelOrderDecision, type CancelDecision } from "@/lib/settings";
import { asBackend, HasuraError } from "@/server/hasura";
import { refundForTarget } from "@/server/dal/payments";
import { getSettings } from "@/server/dal/settings";
import { notifyBookingCancelled, notifyOrderCancelled } from "@/server/notify";
import type { Session } from "@/server/session";

/** What a cancellation would cost, worked out on the server so what the person is told is what is charged. */
export interface CancelQuote extends CancelDecision {
  /** The deposit that is held, and what comes back after the fee. Zero when nothing was paid. */
  deposit: number;
  refund: number;
}

export type CancelResult = { ok: true; fee: number } | { ok: false; error: string };

const kigaliDay = (iso: string): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kigali" }).format(new Date(iso));

interface OrderRow {
  id: string;
  status: string;
  created_at: string;
  listing: { listing_type: string; expected_date: string | null };
  escrow_payment: { amount: string | number; status: string } | null;
}

const loadOrder = async (session: Session, number: string): Promise<OrderRow | undefined> => {
  const data = await asBackend<{ orders: OrderRow[] }>(
    `query($n: String!, $me: uuid!) { orders(where: { order_number: { _eq: $n }, buyer_id: { _eq: $me } }, limit: 1) { id status created_at listing { listing_type expected_date } escrow_payment { amount status } } }`,
    { n: number, me: session.userId },
  );
  return data.orders[0];
};

const quoteOrder = async (o: OrderRow): Promise<CancelQuote> => {
  const s = await getSettings();
  const deposit = o.escrow_payment?.status === "held" ? Number(o.escrow_payment.amount) : 0;
  const decision = cancelOrderDecision(s, {
    status: o.status,
    deposit,
    preorder: o.listing.listing_type === "upcoming" && o.listing.expected_date ? { expectedDate: o.listing.expected_date, orderedOn: kigaliDay(o.created_at) } : undefined,
  });
  return { ...decision, deposit, refund: Math.max(0, deposit - decision.fee) };
};

export const orderCancelQuote = async (session: Session | null, number: string): Promise<CancelQuote | undefined> => {
  if (!session) return undefined;
  const o = await loadOrder(session, number);
  return o ? quoteOrder(o) : undefined;
};

/** The buyer cancels an order. A paid one is refunded through the gateway, less the cancellation fee, and the animals go back on sale. */
export const cancelOrder = async (session: Session | null, number: string): Promise<CancelResult> => {
  if (!session) return { ok: false, error: "Sign in to cancel an order." };
  const o = await loadOrder(session, number);
  if (!o) return { ok: false, error: "This order cannot be cancelled." };
  const quote = await quoteOrder(o);
  if (!quote.allowed) return { ok: false, error: quote.reason ?? "This order can no longer be cancelled." };

  try {
    await asBackend(`mutation($n: String!, $me: uuid!) { cancel_order(args: { p_order_number: $n, p_buyer: $me }) { id } }`, { n: number, me: session.userId });
  } catch (error) {
    if (error instanceof HasuraError && /order_not_cancellable/.test(error.message)) return { ok: false, error: "This order can no longer be cancelled." };
    throw error;
  }
  if (quote.deposit > 0) await refundForTarget({ orderId: o.id }, quote.pct);
  notifyOrderCancelled(number);
  return { ok: true, fee: quote.fee };
};

interface BookingRow {
  id: string;
  status: string;
  fee: string | number;
  paid_amount: string | number | null;
  payment_status: string;
  scheduled_start: string;
  created_at: string;
}

const loadBooking = async (session: Session, number: string): Promise<BookingRow | undefined> => {
  const data = await asBackend<{ vet_bookings: BookingRow[] }>(
    `query($n: String!, $me: uuid!) { vet_bookings(where: { booking_number: { _eq: $n }, customer_id: { _eq: $me } }, limit: 1) { id status fee paid_amount payment_status scheduled_start created_at } }`,
    { n: number, me: session.userId },
  );
  return data.vet_bookings[0];
};

const quoteBooking = async (b: BookingRow): Promise<CancelQuote> => {
  const s = await getSettings();
  const deposit = b.payment_status === "held" ? Number(b.paid_amount ?? b.fee) : 0;
  const decision = cancelBookingDecision(s, { status: b.status, deposit, scheduledStart: b.scheduled_start, createdAt: b.created_at });
  return { ...decision, deposit, refund: Math.max(0, deposit - decision.fee) };
};

export const bookingCancelQuote = async (session: Session | null, number: string): Promise<CancelQuote | undefined> => {
  if (!session) return undefined;
  const b = await loadBooking(session, number);
  return b ? quoteBooking(b) : undefined;
};

/** The customer cancels a booking, unless the visit is too close. A paid deposit is refunded less the cancellation fee. */
export const cancelBookingByCustomer = async (session: Session | null, number: string): Promise<CancelResult> => {
  if (!session) return { ok: false, error: "Sign in to cancel a booking." };
  const b = await loadBooking(session, number);
  if (!b) return { ok: false, error: "This booking cannot be cancelled." };
  const quote = await quoteBooking(b);
  if (!quote.allowed) return { ok: false, error: quote.reason ?? "This booking can no longer be cancelled." };

  try {
    await asBackend(`mutation($id: uuid!, $me: uuid!) { cancel_vet_booking(args: { p_booking: $id, p_customer: $me }) { id } }`, { id: b.id, me: session.userId });
  } catch (error) {
    if (error instanceof HasuraError && /booking_not_cancellable/.test(error.message)) return { ok: false, error: "This booking can no longer be cancelled." };
    throw error;
  }
  if (quote.deposit > 0) await refundForTarget({ bookingId: b.id }, quote.pct);
  notifyBookingCancelled(number);
  return { ok: true, fee: quote.fee };
};
