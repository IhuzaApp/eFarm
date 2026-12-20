import "server-only";
import { z } from "zod";
import { HasuraError, asBackend, asRole } from "@/server/hasura";
import { resolveEscrowAsAdmin } from "@/server/dal/escrow";
import { listRefundsNeedingAttention, refundForTarget, retryRefund, sendPayout, syncPayout } from "@/server/dal/payments";
import { confirmPassword } from "@/server/dal/reauth";
import { actorOf, type Session } from "@/server/session";
import { getSettings } from "@/server/dal/settings";
import { mobileOf } from "@/lib/payments";
import { notifyEarning, notifyPayout } from "@/server/notify";
import { getPayoutAccount } from "@/server/dal/payoutAccounts";
import type { FeeEntry, FinanceData, LedgerEntry, MoneyResult, PayoutRow, WalletRow } from "@/lib/finance";

type PayoutBank = { accountName: string; bankName: string; bankCountry: string; accountNumber: string; swiftCode: string; branch?: string };

/** Everything here is for administrators only. Each function checks the role first, and anything that moves money then asks for the password. */

/* ---------- Reading ---------- */

interface WalletTxn {
  id: string;
  type: "sale" | "fee" | "payout" | "refund" | "deposit";
  amount: string | number;
  status: string;
  description: string;
  counterparty: string | null;
  created_at: string;
  seller: { id: string; name: string } | null;
  vet: { id: string; full_name: string } | null;
  order: { order_number: string } | null;
  vet_booking: { booking_number: string } | null;
}

const walletLabel: Record<WalletTxn["type"], { label: string; group: LedgerEntry["group"] }> = {
  sale: { label: "Sale", group: "in" },
  fee: { label: "Platform fee", group: "fee" },
  payout: { label: "Payout", group: "payout" },
  refund: { label: "Refund", group: "refund" },
  deposit: { label: "Deposit", group: "in" },
};

/** For the sidebar badge: payout requests that nobody has decided on yet. */
export const pendingPayoutCount = async (session: Session): Promise<number> => {
  if (session.role !== "admin") return 0;
  const data = await asRole<{ payouts: { id: string }[] }>(actorOf(session), `{ payouts(where: { status: { _eq: "pending" } }) { id } }`);
  return data.payouts.length;
};

export const getFinanceData = async (session: Session): Promise<FinanceData | null> => {
  if (session.role !== "admin") return null;

  const data = await asRole<{
    wallet_transactions: WalletTxn[];
    escrow_payments: {
      id: string; amount: string | number; status: "held" | "released" | "refunded"; held_since: string; resolved_at: string | null;
      order: { order_number: string; buyer: { full_name: string }; seller: { id: string; name: string } };
    }[];
    vet_bookings: {
      booking_number: string; fee: string | number; paid_amount: string | number | null; status: string; payment_status: string; paid_at: string; updated_at: string; service_name: string; failed_attempts: number;
      customer: { full_name: string }; vet: { id: string; full_name: string };
    }[];
    payouts: { id: string; amount: string | number; fee: string | number; method: "mobile_money" | "bank"; bank_details: PayoutBank | null; status: PayoutRow["status"]; requested_at: string; resolved_at: string | null; destination_account: string | null; failure_code: string | null; seller: { name: string } | null; vet: { full_name: string } | null }[];
    sellers: { id: string; name: string; user: { email: string } | null }[];
    users: { id: string; full_name: string; email: string }[];
  }>(
    actorOf(session),
    `{
      wallet_transactions(order_by: { created_at: desc }, limit: 20000) {
        id type amount status description counterparty created_at
        seller { id name } vet { id full_name } order { order_number } vet_booking { booking_number }
      }
      escrow_payments(limit: 20000) { id amount status held_since resolved_at order { order_number buyer { full_name } seller { id name } } }
      vet_bookings(where: { paid_at: { _is_null: false } }, limit: 20000) {
        booking_number fee paid_amount status payment_status paid_at updated_at service_name failed_attempts customer { full_name } vet { id full_name }
      }
      payouts(order_by: { requested_at: desc }, limit: 5000) { id amount fee method bank_details status requested_at resolved_at destination_account failure_code seller { name } vet { full_name } }
      sellers(order_by: { name: asc }) { id name user { email } }
      users(where: { role: { _eq: "veterinarian" }, status: { _eq: "active" } }, order_by: { full_name: asc }) { id full_name email }
    }`,
  );

  /* ---------- Wallets ---------- */
  const wallets = new Map<string, WalletRow>();
  for (const s of data.sellers) {
    wallets.set(`s:${s.id}`, { key: `s:${s.id}`, kind: "seller", ownerId: s.id, name: s.name, email: s.user?.email, available: 0, held: 0, earned: 0, fees: 0, paidOut: 0 });
  }
  for (const v of data.users) {
    wallets.set(`v:${v.id}`, { key: `v:${v.id}`, kind: "vet", ownerId: v.id, name: v.full_name, email: v.email, available: 0, held: 0, earned: 0, fees: 0, paidOut: 0 });
  }
  for (const t of data.wallet_transactions) {
    const key = t.seller ? `s:${t.seller.id}` : t.vet ? `v:${t.vet.id}` : undefined;
    const w = key ? wallets.get(key) : undefined;
    if (!w) continue;
    const amount = Number(t.amount);
    if (!w.lastActivity || t.created_at > w.lastActivity) w.lastActivity = t.created_at;
    if (t.status !== "completed") continue;
    w.available += amount;
    if (t.type === "sale") w.earned += amount;
    if (t.type === "fee") w.fees -= amount;
    if (t.type === "payout") w.paidOut -= amount;
  }
  for (const e of data.escrow_payments) {
    if (e.status === "held") {
      const w = wallets.get(`s:${e.order.seller.id}`);
      if (w) w.held += Number(e.amount);
    }
  }
  const heldBookings = data.vet_bookings
    .filter((b) => b.payment_status === "held" && (b.status === "requested" || b.status === "confirmed"))
    .map((b) => ({
      number: b.booking_number, vet: b.vet.full_name, customer: b.customer.full_name, service: b.service_name, amount: Number(b.paid_amount ?? b.fee),
      status: b.status as "requested" | "confirmed", failedAttempts: b.failed_attempts, heldSince: b.paid_at,
    }));
  for (const b of data.vet_bookings) {
    if (b.payment_status === "held") {
      const w = wallets.get(`v:${b.vet.id}`);
      if (w) w.held += Number(b.paid_amount ?? b.fee);
    }
  }

  /* ---------- The ledger ---------- */
  const ledger: LedgerEntry[] = [];
  for (const t of data.wallet_transactions) {
    const map = walletLabel[t.type];
    ledger.push({
      id: `w:${t.id}`, at: t.created_at, label: map.label, group: map.group, party: t.seller?.name ?? t.vet?.full_name ?? "Unknown",
      walletKey: t.seller ? `s:${t.seller.id}` : t.vet ? `v:${t.vet.id}` : undefined,
      partyKind: t.seller ? "Seller" : "Vet", reference: t.order?.order_number ?? t.vet_booking?.booking_number, description: t.description,
      amount: Number(t.amount), status: t.status, channel: "Wallet",
    });
  }
  for (const e of data.escrow_payments) {
    const ref = e.order.order_number;
    ledger.push({
      id: `e:${e.id}:held`, at: e.held_since, label: "Payment held", group: "escrow", party: e.order.buyer.full_name, partyKind: "Buyer", reference: ref,
      description: `Held for ${e.order.seller.name}`, amount: Number(e.amount), status: "completed", channel: "Escrow",
    });
    if (e.resolved_at && e.status !== "held") {
      ledger.push({
        id: `e:${e.id}:end`, at: e.resolved_at, label: e.status === "released" ? "Payment released" : "Payment refunded", group: "escrow", party: e.order.buyer.full_name,
        partyKind: "Buyer", reference: ref, description: e.status === "released" ? `Released to ${e.order.seller.name}` : "Returned to the buyer",
        amount: -Number(e.amount), status: "completed", channel: "Escrow",
      });
    }
  }
  for (const b of data.vet_bookings) {
    ledger.push({
      id: `b:${b.booking_number}:held`, at: b.paid_at, label: "Vet fee held", group: "escrow", party: b.customer.full_name, partyKind: "Customer", reference: b.booking_number,
      description: `${b.service_name}, ${b.vet.full_name}`, amount: Number(b.paid_amount ?? b.fee), status: "completed", channel: "Escrow",
    });
    if (b.payment_status === "refunded") {
      ledger.push({
        id: `b:${b.booking_number}:refund`, at: b.updated_at, label: "Vet fee refunded", group: "escrow", party: b.customer.full_name, partyKind: "Customer", reference: b.booking_number,
        description: "Returned to the customer", amount: -Number(b.paid_amount ?? b.fee), status: "completed", channel: "Escrow",
      });
    }
  }
  // Money that came in or went back through the payment gateway.
  const gateway = await asBackend<{
    payment_attempts: {
      id: string; method: string; gateway: string; amount: string | number; service_fee: string | number; cancel_fee: string | number; gateway_fee: string | number;
      created_at: string; completed_at: string | null; updated_at: string; refund_status: string;
      payer_user: { full_name: string }; order: { order_number: string } | null; booking: { booking_number: string } | null;
    }[];
  }>(
    `{ payment_attempts(where: { status: { _eq: "succeeded" } }, order_by: { created_at: desc }, limit: 5000) {
        id method gateway amount service_fee cancel_fee gateway_fee created_at completed_at updated_at refund_status payer_user { full_name } order { order_number } booking { booking_number }
    } }`,
  );
  const methodName: Record<string, string> = { mtn: "MTN Mobile Money", airtel: "Airtel Money", card: "card" };
  const gatewayName: Record<string, string> = { azampay: "AzamPay", pawapay: "PawaPay" };
  for (const g of gateway.payment_attempts) {
    const ref = g.order?.order_number ?? g.booking?.booking_number;
    ledger.push({
      id: `g:${g.id}`, at: g.completed_at ?? g.created_at, label: "Gateway payment", group: "escrow", party: g.payer_user.full_name,
      partyKind: g.order ? "Buyer" : "Customer", reference: ref, description: `Paid by ${methodName[g.method] ?? g.method} via ${gatewayName[g.gateway] ?? g.gateway}`, amount: Number(g.amount), status: "completed", channel: "Gateway",
    });
    if (g.refund_status === "succeeded") {
      ledger.push({
        id: `g:${g.id}:refund`, at: g.updated_at, label: "Gateway refund", group: "refund", party: g.payer_user.full_name,
        partyKind: g.order ? "Buyer" : "Customer", reference: ref, description: `Returned to ${methodName[g.method] ?? g.method} via ${gatewayName[g.gateway] ?? g.gateway}`, amount: -(Number(g.amount) - Number(g.cancel_fee)), status: "completed", channel: "Gateway",
      });
    }
  }
  ledger.sort((a, b) => b.at.localeCompare(a.at));

  /* ---------- What eFarm earned, and what the gateways cost ---------- */
  const fees: FeeEntry[] = [];
  for (const t of data.wallet_transactions) {
    if (t.type !== "fee" || t.status !== "completed") continue;
    fees.push({ id: `f:${t.id}`, at: t.created_at, kind: t.vet ? "vet_fee" : "seller_fee", amount: -Number(t.amount), reference: t.order?.order_number ?? t.vet_booking?.booking_number });
  }
  for (const g of gateway.payment_attempts) {
    const at = g.completed_at ?? g.created_at;
    const ref = g.order?.order_number ?? g.booking?.booking_number;
    // A refunded payment gives the service fee back. Only a cancellation fee stays.
    if (g.refund_status === "none" && Number(g.service_fee) > 0) fees.push({ id: `bf:${g.id}`, at, kind: "buyer_fee", amount: Number(g.service_fee), reference: ref });
    if (g.refund_status === "succeeded" && Number(g.cancel_fee) > 0) fees.push({ id: `cf:${g.id}`, at: g.updated_at, kind: "cancel_fee", amount: Number(g.cancel_fee), reference: ref });
    if (Number(g.gateway_fee) > 0) fees.push({ id: `gc:${g.id}`, at, kind: "gateway_cost", amount: Number(g.gateway_fee), reference: ref });
  }
  for (const p of data.payouts) {
    if (p.status === "paid" && Number(p.fee) > 0) fees.push({ id: `pf:${p.id}`, at: p.resolved_at ?? p.requested_at, kind: "payout_fee", amount: Number(p.fee), reference: `PO-${p.id.slice(0, 6).toUpperCase()}` });
  }

  const platformMax = (await getSettings()).payoutPlatformMax;
  const payouts: PayoutRow[] = data.payouts.map((p) => ({
    id: p.id, code: `PO-${p.id.slice(0, 6).toUpperCase()}`, ownerName: p.seller?.name ?? p.vet?.full_name ?? "Unknown", ownerKind: p.seller ? "seller" : "vet",
    amount: Number(p.amount), fee: Number(p.fee), status: p.status, requestedAt: p.requested_at, resolvedAt: p.resolved_at ?? undefined,
    account: p.method === "bank" ? p.destination_account ?? undefined : p.destination_account ? `${"*".repeat(Math.max(p.destination_account.length - 4, 0))}${p.destination_account.slice(-4)}` : undefined,
    failure: p.failure_code ?? undefined,
    method: p.method,
    network: p.method === "mobile_money" ? mobileOf(p.destination_account ?? "")?.method : undefined,
    overLimit: Number(p.amount) > platformMax,
    bank: p.method === "bank" && p.bank_details && (p.status === "pending" || p.status === "approved") ? { accountName: p.bank_details.accountName, bankName: p.bank_details.bankName, bankCountry: p.bank_details.bankCountry, accountNumber: p.bank_details.accountNumber, swiftCode: p.bank_details.swiftCode, branch: p.bank_details.branch } : undefined,
  }));

  return { wallets: [...wallets.values()].sort((a, b) => b.available - a.available || a.name.localeCompare(b.name)), payouts, ledger, fees, heldBookings, refunds: await listRefundsNeedingAttention(session) };
};

/* ---------- Money moves: each asks for the admin's password first ---------- */

const uuid = z.string().uuid();
const bookingNumber = z.string().regex(/^VB-\d{4,8}$/);
const orderNumber = z.string().regex(/^[A-Z]{2,3}-\d{3,6}$/);

/** Checks who is asking. Returns a result to stop with, or undefined when it is safe to go on. */
const gate = async (session: Session | null, password: unknown): Promise<MoneyResult | undefined> => {
  if (!session || session.role !== "admin") return "not-actionable";
  const check = await confirmPassword(session, password);
  return check === "ok" ? undefined : check === "locked" ? "locked" : "wrong-password";
};

const messageOf = (error: unknown): string => (error instanceof HasuraError ? error.message : "");

export const releaseOrRefundOrder = async (session: Session | null, order: string, decision: "release" | "refund", password: unknown): Promise<MoneyResult> => {
  if (!orderNumber.safeParse(order).success || (decision !== "release" && decision !== "refund")) return "invalid";
  const stop = await gate(session, password);
  if (stop) return stop;
  return (await resolveEscrowAsAdmin(session!, order, decision)) ? "done" : "not-actionable";
};

export const resolveVetBookingPayment = async (session: Session | null, number: string, decision: "release" | "refund", password: unknown): Promise<MoneyResult> => {
  if (!bookingNumber.safeParse(number).success || (decision !== "release" && decision !== "refund")) return "invalid";
  const stop = await gate(session, password);
  if (stop) return stop;

  const found = await asBackend<{ vet_bookings: { id: string }[] }>(
    `query($n: String!) { vet_bookings(where: { booking_number: { _eq: $n } }, limit: 1) { id } }`,
    { n: number },
  );
  const booking = found.vet_bookings[0];
  if (!booking) return "not-actionable";
  try {
    await asBackend(
      `mutation($id: uuid!, $actor: uuid!, $d: String!, $fee: numeric!) { admin_resolve_vet_booking(args: { p_booking: $id, p_actor: $actor, p_decision: $d, p_fee_rate: $fee }) { id } }`,
      { id: booking.id, actor: session!.userId, d: decision, fee: (await getSettings()).vetFeePct / 100 },
    );
    if (decision === "refund") await refundForTarget({ bookingId: booking.id });
    else notifyEarning({ bookingId: booking.id });
    return "done";
  } catch (error) {
    if (/booking_not_actionable|booking_not_confirmed/.test(messageOf(error))) return "not-actionable";
    throw error;
  }
};

const fromSend = (result: Awaited<ReturnType<typeof sendPayout>>): MoneyResult =>
  result === "paid" ? "done" : result === "sent" ? "sending" : result;

export type PayoutDecision = "approve" | "send_azampay" | "send_pawapay" | "manual" | "reject";
const payoutDecisions: PayoutDecision[] = ["approve", "send_azampay", "send_pawapay", "manual", "reject"];

/**
 * Approves or rejects a payout request. An approved one is either sent through AzamPay or PawaPay (never more than the platform limit),
 * or paid by hand: the admin makes the transfer to the phone or bank outside eFarm and then marks it as sent here, which takes the money out of the wallet.
 */
export const decidePayoutRequest = async (session: Session | null, payoutId: string, decision: PayoutDecision, password: unknown): Promise<MoneyResult> => {
  if (!uuid.safeParse(payoutId).success || !payoutDecisions.includes(decision)) return "invalid";
  const stop = await gate(session, password);
  if (stop) return stop;
  const found = await asBackend<{ payouts_by_pk: { method: string; status: string; fee: string | number } | null }>(`query($id: uuid!) { payouts_by_pk(id: $id) { method status fee } }`, { id: payoutId });
  const payout = found.payouts_by_pk;
  if (!payout) return "not-actionable";

  if (decision === "send_azampay" || decision === "send_pawapay") return fromSend(await sendPayout(session!, payoutId, decision === "send_azampay" ? "azampay" : "pawapay"));

  try {
    if (decision === "manual") {
      // Nothing went through a gateway, so there is no gateway fee: the person gets the full amount.
      if (payout.status === "pending") {
        await asBackend(`mutation($id: uuid!, $actor: uuid!) { decide_payout(args: { p_payout: $id, p_actor: $actor, p_decision: "approve" }) { id } }`, { id: payoutId, actor: session!.userId });
      }
      if (Number(payout.fee) !== 0) await asBackend(`mutation($id: uuid!) { update_payouts_by_pk(pk_columns: { id: $id }, _set: { fee: 0 }) { id } }`, { id: payoutId });
    }
    await asBackend(
      `mutation($id: uuid!, $actor: uuid!, $d: String!) { decide_payout(args: { p_payout: $id, p_actor: $actor, p_decision: $d }) { id } }`,
      { id: payoutId, actor: session!.userId, d: decision === "manual" ? "pay" : decision },
    );
    if (decision === "reject") notifyPayout(payoutId, "rejected");
    if (decision === "manual") notifyPayout(payoutId, "paid");
    return "done";
  } catch (error) {
    const m = messageOf(error);
    if (/insufficient_balance/.test(m)) return "insufficient";
    if (/payout_not_actionable|payout_not_found/.test(m)) return "not-actionable";
    throw error;
  }
};
/** Pays a wallet out in one step, to the MTN number on the owner's account. The amount can never be more than the wallet has free. */
export const payOutWallet = async (session: Session | null, kind: "seller" | "vet", ownerId: string, amount: unknown, password: unknown): Promise<MoneyResult> => {
  const value = typeof amount === "number" ? Math.round(amount) : NaN;
  if ((kind !== "seller" && kind !== "vet") || !uuid.safeParse(ownerId).success || !(value >= 1) || value > 1_000_000_000) return "invalid";
  const stop = await gate(session, password);
  if (stop) return stop;
  // The platform sends up to its limit. Anything bigger is paid by hand and marked as sent on the Payouts tab.
  if (value > (await getSettings()).payoutPlatformMax) return "too-large";

  const owner = await asBackend<{ sellers_by_pk?: { user: { id: string; phone: string | null } | null } | null; users_by_pk?: { id: string; phone: string | null } | null }>(
    kind === "seller"
      ? `query($id: uuid!) { sellers_by_pk(id: $id) { user { id phone } } }`
      : `query($id: uuid!) { users_by_pk(id: $id) { id phone } }`,
    { id: ownerId },
  );
  const person = kind === "seller" ? owner.sellers_by_pk?.user : owner.users_by_pk;
  // Money goes where the person said in their payout details. A bank account cannot be paid in one step: use their payout request instead.
  const saved = person ? await getPayoutAccount(person.id) : undefined;
  if (saved?.method === "bank") return "no-account";
  const account = mobileOf((saved?.mobileNumber ?? person?.phone) ?? "")?.msisdn;
  if (!account) return "no-account";

  let payoutId: string;
  try {
    const made = await asBackend<{ request_payout: { id: string }[] }>(
      `mutation($s: uuid, $v: uuid, $amount: numeric!, $account: String!) { request_payout(args: { p_seller: $s, p_vet: $v, p_amount: $amount, p_account: $account }) { id } }`,
      { s: kind === "seller" ? ownerId : null, v: kind === "vet" ? ownerId : null, amount: value, account },
    );
    payoutId = made.request_payout[0].id;
    await asBackend(
      `mutation($id: uuid!, $actor: uuid!) { decide_payout(args: { p_payout: $id, p_actor: $actor, p_decision: "approve" }) { id } }`,
      { id: payoutId, actor: session!.userId },
    );
  } catch (error) {
    if (/insufficient_balance|bad_amount/.test(messageOf(error))) return "insufficient";
    throw error;
  }
  return fromSend(await sendPayout(session!, payoutId));
};

/** Asks the gateway where a payout that is being sent stands. Read only, so no password. */
export const checkPayoutStatus = async (session: Session | null, payoutId: string): Promise<MoneyResult> => {
  if (!session || session.role !== "admin" || !uuid.safeParse(payoutId).success) return "not-actionable";
  const result = await syncPayout(payoutId);
  return result === "paid" ? "done" : result === "failed" ? "failed" : result === "processing" ? "sending" : "not-actionable";
};

/** Tries again to return a payment through the gateway. */
export const retryGatewayRefund = async (session: Session | null, attemptId: string, password: unknown): Promise<MoneyResult> => {
  if (!uuid.safeParse(attemptId).success) return "invalid";
  const stop = await gate(session, password);
  if (stop) return stop;
  return (await retryRefund(session!, attemptId)) ? "done" : "failed";
};
