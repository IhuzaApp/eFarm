import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { feeOf, gatewayCost, payoutRule, quotePayment, type FeeRule } from "@/lib/settings";
import { expireUnpaidOrders } from "@/server/dal/reservations";
import { getSettings } from "@/server/dal/settings";
import { MTN_ERROR, mobileOf, normalizeAirtel, normalizeMtn, payInputSchema, payoutRequestSchema, type GatewayId, type PaymentView, type PayoutRequestResult, type StartPaymentResult } from "@/lib/payments";
import { encryptCode, generateCode, hashCode } from "@/server/crypto";
import {
  GatewayError, cancelCardPayment, createCardPayment, createMtnCollection, createMtnPayout, gatewayConfigured, getCardPayment, getMtnCollection, getPayout,
  refundCardPayment, type GatewayPayment, type GatewayStatus,
} from "@/server/azampay";
import * as pawa from "@/server/pawapay";
import { backupFor, pickMobileGateway, track } from "@/server/dal/gateways";
import { HasuraError, asBackend } from "@/server/hasura";
import { notifyPaymentReceived, notifyPayout, notifyRefund } from "@/server/notify";
import { getPayoutAccount } from "@/server/dal/payoutAccounts";
import { describePayoutAccount, type PayoutAccount } from "@/lib/payout-account";
import { canBuy, type Session } from "@/server/session";
import type { GatewayRefund } from "@/lib/finance";

interface AttemptRow {
  id: string;
  purpose: "order" | "vet_booking";
  order_id: string | null;
  booking_id: string | null;
  payer_user_id: string;
  method: "mtn" | "airtel" | "card";
  gateway: GatewayId;
  amount: string | number;
  deposit_percent: number;
  base_amount: string | number | null;
  service_fee: string | number;
  cancel_fee: string | number;
  merchant_reference: string;
  pg_reference: string | null;
  provider_status: string | null;
  status: "created" | "pending" | "succeeded" | "failed" | "expired" | "cancelled";
  failure_code: string | null;
  checkout_url: string | null;
  payer_account: string | null;
  settled_at: string | null;
  settle_note: string | null;
  refund_status: "none" | "pending" | "succeeded" | "failed";
  refund_reference: string | null;
  refund_note: string | null;
  created_at: string;
  order: { order_number: string } | null;
  booking: { booking_number: string } | null;
}

const attemptFields = `id purpose order_id booking_id payer_user_id method gateway amount deposit_percent base_amount service_fee cancel_fee merchant_reference pg_reference provider_status status failure_code checkout_url
  payer_account settled_at settle_note refund_status refund_reference refund_note created_at order { order_number } booking { booking_number }`;

const FINAL = new Set<AttemptRow["status"]>(["succeeded", "failed", "expired", "cancelled"]);
/** A waiting payment younger than this is picked up again instead of starting a second charge. */
const RESUME_MS = 10 * 60_000;

/** A refusal that proves the gateway did not take the request, so the same request can safely go to the backup gateway. */
const canFailOver = (error: unknown): boolean =>
  error instanceof GatewayError &&
  (error.status === 502 || error.status === 503 || ["auth_failed", "not_configured", "provider_unavailable", "PROVIDER_TEMPORARILY_UNAVAILABLE", "payout_liquidity_unavailable"].includes(error.code));

const notFound = (error: unknown): boolean => error instanceof GatewayError && /not_found$/i.test(error.code);

const appUrl = (): string | undefined => {
  const url = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return url?.startsWith("https://") ? url : undefined;
};

const reference = (prefix: string) => `${prefix}-${randomBytes(3).toString("hex").toUpperCase()}`;

const updateAttempt = async (id: string, set: Record<string, unknown>): Promise<AttemptRow> => {
  const data = await asBackend<{ update_payment_attempts_by_pk: AttemptRow }>(
    `mutation($id: uuid!, $set: payment_attempts_set_input!) { update_payment_attempts_by_pk(pk_columns: { id: $id }, _set: $set) { ${attemptFields} } }`,
    { id, set },
  );
  const updated = data.update_payment_attempts_by_pk;
  // The refund receipt is issued once, even if this status is written again by a retry or a callback.
  if (set.refund_status === "succeeded") notifyRefund(id);
  return updated;
};

const findAttempt = async (where: Record<string, unknown>): Promise<AttemptRow | undefined> => {
  const data = await asBackend<{ payment_attempts: AttemptRow[] }>(
    `query($where: payment_attempts_bool_exp!) { payment_attempts(where: $where, order_by: { created_at: desc }, limit: 1) { ${attemptFields} } }`,
    { where },
  );
  return data.payment_attempts[0];
};

/* ---------- Refunds ---------- */

const MOBILE_STILL_GOING = (s: GatewayStatus) => s === "pending" || s === "review";

/** Starts, or checks on, the return of a paid attempt to the person who paid. Never throws: a failure is recorded for an admin. */
export const refundAttempt = async (a: AttemptRow): Promise<AttemptRow> => {
  if (a.status !== "succeeded" || a.refund_status === "succeeded") return a;
  // A cancellation fee stays with eFarm, so only the rest goes back.
  const back = Number(a.amount) - Number(a.cancel_fee);
  const partial = Number(a.cancel_fee) > 0 ? back : undefined;
  if (back < 1) return updateAttempt(a.id, { refund_status: "succeeded", refund_note: null });

  try {
    if (a.method === "card") {
      if (!a.pg_reference) return await updateAttempt(a.id, { refund_status: "failed", refund_note: "no_gateway_reference" });
      const ref = reference(`RF-${a.id.slice(0, 8).toUpperCase()}`);
      const result = await track("azampay", () => refundCardPayment(a.pg_reference!, ref, "Order or booking was not completed", partial));
      return await updateAttempt(a.id, { refund_reference: ref, refund_status: result.status === "failed" ? "failed" : "succeeded", refund_note: result.status === "failed" ? "refund_failed" : null });
    }

    // A mobile money refund goes back through the gateway that took the payment, to the wallet that paid.
    // Its reference is kept first, so it can be checked, and sent again under the same key.
    if (a.gateway === "pawapay") {
      const ref = a.refund_reference ?? randomUUID();
      const current = a.refund_reference ? a : await updateAttempt(a.id, { refund_reference: ref, refund_status: "pending", refund_note: null });
      let gw: GatewayPayment;
      try {
        gw = await track("pawapay", () => pawa.getRefund(ref));
      } catch (error) {
        if (!notFound(error)) throw error;
        await track("pawapay", () => pawa.createRefund({ refundId: ref, depositId: a.id, amount: back }));
        return current;
      }
      if (gw.status === "succeeded") return await updateAttempt(a.id, { refund_status: "succeeded", refund_note: null });
      if (MOBILE_STILL_GOING(gw.status)) return current;
      return await updateAttempt(a.id, { refund_status: "failed", refund_note: gw.failureCode ?? "refund_failed", refund_reference: null });
    }

    if (a.method === "mtn") {
      if (!a.payer_account) return await updateAttempt(a.id, { refund_status: "failed", refund_note: "no_payer_account" });
      const ref = a.refund_reference ?? reference(`RF-${a.id.slice(0, 8).toUpperCase()}`);
      const current = a.refund_reference ? a : await updateAttempt(a.id, { refund_reference: ref, refund_status: "pending", refund_note: null });
      let gw: GatewayPayment;
      try {
        gw = await track("azampay", () => getPayout(ref));
      } catch (error) {
        if (!notFound(error)) throw error;
        gw = await track("azampay", () => createMtnPayout({ reference: ref, amount: back, phone: a.payer_account!, name: "eFarm customer", description: "eFarm refund", idempotencyKey: ref }));
      }
      if (gw.status === "succeeded") return await updateAttempt(a.id, { refund_status: "succeeded", refund_note: null });
      if (gw.status === "failed" || gw.status === "expired" || gw.status === "cancelled") {
        return await updateAttempt(a.id, { refund_status: "failed", refund_note: gw.failureCode ?? "payout_failed", refund_reference: null });
      }
      return current;
    }
    return await updateAttempt(a.id, { refund_status: "failed", refund_note: "method_not_refundable" });
  } catch (error) {
    // A busy gateway is not a failure: the refund stays on its way and is checked again.
    if (error instanceof GatewayError && error.retryable && a.method !== "card") return a;
    const note = error instanceof GatewayError ? error.code : "error";
    return updateAttempt(a.id, { refund_status: "failed", refund_note: note, ...(a.method !== "card" ? { refund_reference: null } : {}) }).catch(() => a);
  }
};

/** After an order or a booking has been refunded in the database, send the money back through the gateway. `keepPct` is the share of the deposit eFarm keeps (a cancellation fee). */
export const refundForTarget = async (target: { orderId: string } | { bookingId: string }, keepPct = 0): Promise<void> => {
  const where = "orderId" in target ? { order_id: { _eq: target.orderId } } : { booking_id: { _eq: target.bookingId } };
  const data = await asBackend<{ payment_attempts: AttemptRow[] }>(
    `query($where: payment_attempts_bool_exp!) { payment_attempts(where: $where) { ${attemptFields} } }`,
    { where: { ...where, status: { _eq: "succeeded" }, settled_at: { _is_null: false }, refund_status: { _eq: "none" } } },
  );
  for (const a of data.payment_attempts) {
    const keep = keepPct > 0 ? Math.round((Number(a.base_amount ?? a.amount) * keepPct) / 100) : 0;
    // Marked first, so two refunds can never start for one payment.
    const claimed = await asBackend<{ update_payment_attempts: { affected_rows: number } }>(
      `mutation($id: uuid!, $keep: numeric!) { update_payment_attempts(where: { id: { _eq: $id }, refund_status: { _eq: "none" } }, _set: { refund_status: "pending", cancel_fee: $keep }) { affected_rows } }`,
      { id: a.id, keep },
    );
    if (claimed.update_payment_attempts.affected_rows === 1) await refundAttempt({ ...a, refund_status: "pending", cancel_fee: keep });
  }
};

/* ---------- Applying what the gateway says ---------- */

const settle = async (a: AttemptRow): Promise<AttemptRow> => {
  if (a.status !== "succeeded" || a.settled_at || a.refund_status !== "none") return a;
  const targetId = a.order_id ?? a.booking_id;
  if (!targetId) return a;

  const code = generateCode();
  const result = await asBackend<{ settle_payment: AttemptRow[] }>(
    `mutation($a: uuid!, $h: String!, $c: String!) { settle_payment(args: { p_attempt: $a, p_hash: $h, p_cipher: $c }) { ${attemptFields} } }`,
    { a: a.id, h: hashCode(targetId, code), c: encryptCode(code) },
  );
  const settled = result.settle_payment[0] ?? a;
  if (settled.settled_at && !settled.settle_note && settled.refund_status === "none") notifyPaymentReceived({ attemptId: settled.id, orderId: settled.order_id, bookingId: settled.booking_id });
  return settled.refund_status === "pending" ? refundAttempt(settled) : settled;
};

const toAttemptStatus = (s: GatewayStatus): AttemptRow["status"] => (s === "review" ? "pending" : s);

/** Records what the gateway reported, then applies the money if it was paid. Safe to call again and again. */
const applyGateway = async (a: AttemptRow, gw: GatewayPayment): Promise<AttemptRow> => {
  // Money that was received stays received.
  if (a.status === "succeeded") return settle(a);

  let status = toAttemptStatus(gw.status);
  const set: Record<string, unknown> = {
    pg_reference: gw.pgReference || a.pg_reference,
    provider_status: gw.rawStatus.slice(0, 60),
    failure_code: gw.failureCode ?? null,
    ...(gw.checkoutUrl ? { checkout_url: gw.checkoutUrl } : {}),
  };
  if (status === "succeeded" && gw.amount !== undefined && Math.round(gw.amount) !== Math.round(Number(a.amount))) {
    status = "failed";
    Object.assign(set, { failure_code: "amount_mismatch", settle_note: "amount_mismatch" });
  }
  set.status = status;
  if (status === "succeeded") set.gateway_fee = gatewayCost(await getSettings(), a.gateway, a.method, Number(a.amount));
  if (FINAL.has(status)) set.completed_at = new Date().toISOString();

  const updated = await updateAttempt(a.id, set);
  return status === "succeeded" ? settle(updated) : updated;
};

/** Asks the gateway where an attempt stands, and applies the answer. */
const pollAttempt = async (a: AttemptRow): Promise<AttemptRow> => {
  try {
    if (a.status === "succeeded") return settle(a);
    if (a.gateway === "pawapay") return await applyGateway(a, await track("pawapay", () => pawa.getDeposit(a.id)));
    if (a.method === "mtn") return await applyGateway(a, await track("azampay", () => getMtnCollection(a.merchant_reference)));
    if (a.method === "card" && a.pg_reference) return await applyGateway(a, await track("azampay", () => getCardPayment(a.pg_reference!)));
  } catch (error) {
    // Not found yet, or the gateway is busy: the attempt stays as it is and is checked again soon.
    if (!(error instanceof GatewayError)) throw error;
  }
  return a;
};

/* ---------- Starting a payment ---------- */

interface Target {
  kind: "order" | "vet_booking";
  id: string;
  number: string;
  amount: number;
  title: string;
}

const loadTarget = async (session: Session, input: { purpose: "order" | "vet_booking"; reference: string }): Promise<Target | undefined> => {
  if (input.purpose === "order") {
    // A reservation that ran out of time is released first, so it cannot be paid after it has gone back on sale.
    await expireUnpaidOrders();
    const data = await asBackend<{ orders: { id: string; order_number: string; total_amount: string | number; listing: { title: string }; escrow_payment: { id: string } | null }[] }>(
      `query($n: String!, $me: uuid!) { orders(where: { order_number: { _eq: $n }, buyer_id: { _eq: $me }, status: { _eq: "reserved" } }, limit: 1) { id order_number total_amount listing { title } escrow_payment { id } } }`,
      { n: input.reference, me: session.userId },
    );
    const o = data.orders[0];
    return o && !o.escrow_payment ? { kind: "order", id: o.id, number: o.order_number, amount: Number(o.total_amount), title: o.listing.title } : undefined;
  }
  const data = await asBackend<{ vet_bookings: { id: string; booking_number: string; fee: string | number; service_name: string }[] }>(
    `query($n: String!, $me: uuid!) { vet_bookings(where: { booking_number: { _eq: $n }, customer_id: { _eq: $me }, status: { _eq: "awaiting_payment" } }, limit: 1) { id booking_number fee service_name } }`,
    { n: input.reference, me: session.userId },
  );
  const b = data.vet_bookings[0];
  return b ? { kind: "vet_booking", id: b.id, number: b.booking_number, amount: Number(b.fee), title: b.service_name } : undefined;
};

const friendly = (error: GatewayError, method: "mtn" | "airtel" | "card"): string => {
  switch (error.code) {
    case "invalid_msisdn":
    case "INVALID_PHONE_NUMBER": return method === "airtel" ? "That does not look like an Airtel Rwanda number. Check it and try again." : MTN_ERROR;
    case "not_configured":
    case "auth_failed":
    case "merchant_not_active":
    case "missing_scope": return "Online payment is not available right now. Please try again later.";
    case "amount_below_fee": return "This amount is too small to pay online.";
    case "AMOUNT_OUT_OF_BOUNDS": return "This amount is outside what mobile money allows for one payment. Try a card instead.";
    case "duplicate_merchant_reference":
    case "duplicate": return "That payment was already started. Open it from your list and try again.";
    case "PROVIDER_TEMPORARILY_UNAVAILABLE": return `${method === "airtel" ? "Airtel" : "MTN"} is not taking payments right now. Please try again in a few minutes.`;
    default: return "We could not start the payment. Nothing was charged. Please try again.";
  }
};

/** Sends one collection to the gateway that was chosen for it. */
const sendCollection = async (gateway: GatewayId, a: AttemptRow, p: { amount: number; account?: string; description: string; name: string; email: string; phone?: string }): Promise<GatewayPayment> => {
  if (a.method === "card") {
    return track("azampay", () =>
      createCardPayment({
        reference: a.merchant_reference,
        amount: p.amount,
        description: p.description,
        customer: { name: p.name, email: p.email, ...(p.phone ? { phone: p.phone } : {}) },
        returnUrl: appUrl() ? `${appUrl()}/pay/${a.id}` : undefined,
        cancelUrl: appUrl() ? `${appUrl()}/pay/${a.id}` : undefined,
        idempotencyKey: `pay-${a.id}`,
      }),
    );
  }
  const method = a.method as "mtn" | "airtel";
  if (gateway === "pawapay") return track("pawapay", () => pawa.createDeposit({ depositId: a.id, amount: p.amount, method, phone: p.account! }));
  return track("azampay", () => createMtnCollection({ reference: a.merchant_reference, amount: p.amount, phone: p.account!, name: p.name, description: p.description, idempotencyKey: `pay-${a.id}` }));
};

export const startPayment = async (session: Session | null, raw: unknown): Promise<StartPaymentResult> => {
  if (!session || !canBuy(session)) return { ok: false, error: "Sign in with a buyer or seller account to pay." };
  const parsed = payInputSchema.safeParse(raw);
  if (!parsed.success) {
    const phone = parsed.error.issues.find((i) => i.path[0] === "phone");
    return phone ? { ok: false, error: phone.message, field: "phone" } : { ok: false, error: "Check the payment details and try again." };
  }
  const input = parsed.data;

  // Cards always go through AzamPay. Airtel only goes through PawaPay. MTN goes through whichever gateway is taking mobile money now.
  let gateway: GatewayId;
  if (input.method === "card") gateway = "azampay";
  else if (input.method === "airtel") gateway = "pawapay";
  else gateway = (await pickMobileGateway()).gateway;
  const available = gateway === "pawapay" ? pawa.pawapayConfigured() : gatewayConfigured();
  if (!available) return { ok: false, error: input.method === "airtel" ? "Airtel Money is not available right now." : "Online payment is not available right now. Please try again later." };

  const target = await loadTarget(session, input);
  if (!target) return { ok: false, error: input.purpose === "order" ? "This order cannot be paid now. It may already be paid or not yet approved by the seller." : "This booking cannot be paid now." };
  if (!(target.amount >= 1) || !Number.isInteger(target.amount)) return { ok: false, error: "This amount cannot be paid online. Contact the eFarm support team." };
  const settings = await getSettings();
  if (!settings.depositOptions.includes(input.depositPercent)) return { ok: false, error: "Choose one of the amounts offered to pay now." };
  const quote = quotePayment(settings, target.amount, input.depositPercent, target.kind);
  if (quote.deposit < 1) return { ok: false, error: "This amount cannot be paid online. Contact the eFarm support team." };

  const targetWhere = target.kind === "order" ? { order_id: { _eq: target.id } } : { booking_id: { _eq: target.id } };

  // A payment that is still waiting is picked up again, so a double tap never charges twice.
  const waiting = await findAttempt({ ...targetWhere, method: { _eq: input.method }, deposit_percent: { _eq: input.depositPercent }, status: { _eq: "pending" }, created_at: { _gte: new Date(Date.now() - RESUME_MS).toISOString() } });
  if (waiting) return { ok: true, attemptId: waiting.id };

  const payer = await asBackend<{ users_by_pk: { phone: string | null } | null }>(`query($id: uuid!) { users_by_pk(id: $id) { phone } }`, { id: session.userId });
  const account = input.method === "mtn" ? normalizeMtn(input.phone ?? "") : input.method === "airtel" ? normalizeAirtel(input.phone ?? "") : undefined;
  const description = `eFarm ${target.number}`.slice(0, 120);
  const details = { amount: quote.charge, account, description, name: session.name, email: session.email, phone: payer.users_by_pk?.phone?.replace(/\D/g, "") || undefined };

  const begin = async (via: GatewayId): Promise<StartPaymentResult & { retry?: boolean }> => {
    const created = await asBackend<{ insert_payment_attempts_one: AttemptRow }>(
      `mutation($o: payment_attempts_insert_input!) { insert_payment_attempts_one(object: $o) { ${attemptFields} } }`,
      {
        o: {
          purpose: target.kind,
          ...(target.kind === "order" ? { order_id: target.id } : { booking_id: target.id }),
          payer_user_id: session.userId,
          method: input.method,
          gateway: via,
          amount: quote.charge,
          deposit_percent: quote.depositPercent,
          base_amount: quote.deposit,
          service_fee: quote.serviceFee,
          merchant_reference: reference(target.number),
          payer_account: account ?? null,
        },
      },
    );
    const attempt = created.insert_payment_attempts_one;
    try {
      await applyGateway(attempt, await sendCollection(via, attempt, details));
      return { ok: true, attemptId: attempt.id };
    } catch (error) {
      if (!(error instanceof GatewayError)) throw error;
      await updateAttempt(attempt.id, { status: "failed", failure_code: error.code.slice(0, 60), completed_at: new Date().toISOString() });
      return { ok: false, error: friendly(error, input.method), field: /msisdn|PHONE/i.test(error.code) ? "phone" : undefined, retry: input.method !== "card" && canFailOver(error) };
    }
  };

  let result = await begin(gateway);
  // When the gateway refused outright and the other one is healthy, the same payment is started there. The customer never sees the switch.
  if (!result.ok && result.retry && input.method === "mtn") {
    const backup = await backupFor(gateway);
    if (backup) result = await begin(backup);
  }
  return result.ok ? { ok: true, attemptId: result.attemptId } : { ok: false, error: result.error, field: result.field };
};

/* ---------- Showing a payment ---------- */

const money = (n: number) => `RWF ${n.toLocaleString("en-US")}`;

const failureText = (code: string | null): string => {
  switch (code) {
    case "provider_rejected":
    case "PAYMENT_NOT_APPROVED": return "The payment was declined or cancelled. Nothing was charged.";
    case "not_found_at_provider":
    case "not_sent": return "The payment never reached your provider. Nothing was charged.";
    case "amount_mismatch": return "The amount paid did not match. The eFarm support team will check it and contact you.";
    case "inquiry_ladder_exhausted": return "We could not get a final answer from your provider. The eFarm support team will check it.";
    case "INSUFFICIENT_BALANCE": return "There was not enough money in your mobile money wallet. Nothing was charged.";
    case "PAYER_NOT_FOUND": return "That number has no mobile money wallet. Nothing was charged.";
    case "PAYER_LIMIT_REACHED": return "Your mobile money limit was reached. Nothing was charged.";
    default: return "The payment did not go through. Nothing was charged.";
  }
};

export const toView = (a: AttemptRow): PaymentView => {
  const amount = Number(a.amount);
  const applied = !!a.settled_at;
  const refunding = a.status === "succeeded" && !applied && a.refund_status !== "none";
  const number = a.order?.order_number ?? a.booking?.booking_number ?? "";
  const base = { id: a.id, method: a.method, purpose: a.purpose, reference: number, amount, applied, refunding, backTo: a.purpose === "order" ? "/dashboard/orders" : "/vets/bookings" };

  if (applied) {
    return { ...base, status: "succeeded", message: a.purpose === "order"
      ? `Payment of ${money(amount)} received. Your money is held safely until you give the seller your confirmation code.`
      : `Payment of ${money(amount)} received. The vet is paid only after the visit, with your confirmation code.` };
  }
  if (refunding) {
    return { ...base, status: "failed", message: `We received ${money(amount)} but the ${a.purpose === "order" ? "order" : "booking"} could no longer take it. ${a.refund_status === "succeeded" ? "The money has been returned to you." : "The money is being returned to you."}` };
  }
  if (a.status === "succeeded") return { ...base, status: "pending", message: "Payment received. Finishing up…" };
  if (a.status === "failed") return { ...base, status: "failed", message: failureText(a.failure_code) };
  if (a.status === "expired") return { ...base, status: "expired", message: "The payment timed out. Nothing was charged. You can try again." };
  if (a.status === "cancelled") return { ...base, status: "cancelled", message: "The payment was cancelled. Nothing was charged." };

  return {
    ...base,
    status: "pending",
    checkoutUrl: a.method === "card" ? a.checkout_url ?? undefined : undefined,
    message: a.method === "card"
      ? `Continue on the secure card page to pay ${money(amount)}.`
      : `Check your phone and approve the ${money(amount)} payment with your ${a.method === "airtel" ? "Airtel" : "MTN"} PIN.`,
  };
};

/** The payer (or an admin) opens one payment. A waiting payment is checked with the gateway first. */
export const refreshPayment = async (session: Session | null, id: string): Promise<PaymentView | undefined> => {
  if (!session || !/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  let attempt = await findAttempt({ id: { _eq: id }, ...(session.role === "admin" ? {} : { payer_user_id: { _eq: session.userId } }) });
  if (!attempt) return undefined;
  if (attempt.status === "created" || attempt.status === "pending" || (attempt.status === "succeeded" && !attempt.settled_at && attempt.refund_status === "none")) {
    attempt = await pollAttempt(attempt);
  }
  if (attempt.status === "succeeded" && attempt.refund_status === "pending") attempt = await refundAttempt(attempt);
  return toView(attempt);
};

/** Cancels a card payment the customer has not paid yet, so they can choose another way. */
export const cancelPayment = async (session: Session | null, id: string): Promise<boolean> => {
  if (!session) return false;
  const attempt = await findAttempt({ id: { _eq: id }, payer_user_id: { _eq: session.userId }, method: { _eq: "card" }, status: { _in: ["created", "pending"] } });
  if (!attempt) return false;
  try {
    if (attempt.pg_reference) await cancelCardPayment(attempt.pg_reference);
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
  }
  const polled = await pollAttempt(attempt);
  if (polled.status === "succeeded") return false;
  await updateAttempt(attempt.id, { status: "cancelled", completed_at: new Date().toISOString() });
  return true;
};

/* ---------- Webhooks ---------- */

/**
 * A webhook only says "look at this reference". The status itself is always read from the gateway,
 * so a forged or out-of-order message cannot mark anything paid.
 */
export const handleGatewayEvent = async (eventId: string, type: string, data: Record<string, unknown>): Promise<void> => {
  const seen = await asBackend<{ payment_events_by_pk: { event_id: string } | null }>(`query($id: String!) { payment_events_by_pk(event_id: $id) { event_id } }`, { id: eventId });
  if (seen.payment_events_by_pk) return;

  const ref = String(data.merchantReference ?? data.merchantReferenceId ?? "");
  if (ref) {
    if (type.startsWith("rw.payout") || ref.startsWith("RF-")) {
      if (ref.startsWith("RF-")) {
        const a = await findAttempt({ refund_reference: { _eq: ref } });
        if (a) await refundAttempt(a);
      } else {
        await syncPayoutByReference(ref);
      }
    } else if (type.startsWith("rw.collection") || type === "payment.callback") {
      const a = await findAttempt({ merchant_reference: { _eq: ref } });
      if (a) await pollAttempt(a);
    }
  }

  await asBackend(
    `mutation($o: payment_events_insert_input!) { insert_payment_events_one(object: $o, on_conflict: { constraint: payment_events_pkey, update_columns: [] }) { event_id } }`,
    { o: { event_id: eventId, event_type: type.slice(0, 80) } },
  );
};

/**
 * A PawaPay callback only says "look at this payment". It is never trusted: the status is read back from PawaPay, so a forged or
 * repeated callback can change nothing but a check.
 */
export const handlePawapayEvent = async (kind: "deposit" | "payout" | "refund", id: string): Promise<void> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  if (kind === "deposit") {
    const a = await findAttempt({ id: { _eq: id }, gateway: { _eq: "pawapay" } });
    if (a) await pollAttempt(a);
  } else if (kind === "payout") {
    await syncPayoutByReference(id);
  } else {
    const a = await findAttempt({ refund_reference: { _eq: id }, gateway: { _eq: "pawapay" } });
    if (a) await refundAttempt(a);
  }
};

/* ---------- Payouts ---------- */

interface PayoutRow {
  id: string;
  status: "pending" | "approved" | "processing" | "paid" | "rejected";
  gateway: GatewayId;
  method: "mobile_money" | "bank";
  amount: string | number;
  fee: string | number;
  destination_account: string | null;
  merchant_reference: string | null;
  failure_code: string | null;
  processing_started_at: string | null;
  seller_id: string | null;
  vet_id: string | null;
  seller: { name: string; user: { phone: string | null } | null } | null;
  vet: { full_name: string; phone: string | null } | null;
}

const payoutFields = `id status gateway method amount fee destination_account merchant_reference failure_code processing_started_at seller_id vet_id seller { name user { phone } } vet { full_name phone }`;

/** What actually reaches the person: the amount asked for, less eFarm's payout fee. */
const sentAmount = (p: PayoutRow): number => Number(p.amount) - Number(p.fee);

const finishPayout = async (p: PayoutRow, success: boolean, gw: GatewayPayment | undefined, failure?: string) => {
  const done = await asBackend<{ finish_payout: { id: string; status: string }[] }>(
    `mutation($id: uuid!, $ok: Boolean!, $pg: String, $st: String, $f: String) { finish_payout(args: { p_payout: $id, p_success: $ok, p_pg_reference: $pg, p_status: $st, p_failure: $f }) { id status } }`,
    { id: p.id, ok: success, pg: gw?.pgReference ?? null, st: gw?.rawStatus ?? null, f: failure ?? null },
  );
  // A failed send goes back to the admin to retry, so only the person's good news is emailed.
  if (success && p.status === "processing" && done.finish_payout[0]?.status === "paid") notifyPayout(p.id, "paid");
  return done;
};

const applyPayoutResult = async (p: PayoutRow, gw: GatewayPayment): Promise<"paid" | "failed" | "processing"> => {
  if (gw.status === "succeeded") {
    await finishPayout(p, true, gw);
    return "paid";
  }
  if (gw.status === "failed" || gw.status === "expired" || gw.status === "cancelled") {
    await finishPayout(p, false, gw, gw.failureCode ?? "payout_failed");
    return "failed";
  }
  return "processing";
};

const loadPayout = async (where: Record<string, unknown>): Promise<PayoutRow | undefined> => {
  const data = await asBackend<{ payouts: PayoutRow[] }>(`query($where: payouts_bool_exp!) { payouts(where: $where, limit: 1) { ${payoutFields} } }`, { where });
  return data.payouts[0];
};

/** The reference a payout is sent under. PawaPay wants a UUID, AzamPay a readable code. */
const payoutReference = (gateway: GatewayId, payoutId: string): string => (gateway === "pawapay" ? randomUUID() : reference(`PO-${payoutId.slice(0, 8).toUpperCase()}`));

/**
 * Sends the payout to its gateway under its own reference. The reference is also the idempotency key, so sending it twice can never pay twice.
 * If the gateway refuses outright (it is down) and the other one is healthy, the payout moves there once and is sent again under a new reference.
 */
const submitPayout = async (p: PayoutRow, ref: string, switched = false): Promise<"paid" | "failed" | "processing" | "insufficient"> => {
  const mobile = mobileOf(p.destination_account ?? p.seller?.user?.phone ?? p.vet?.phone ?? "");
  if (!mobile) {
    await finishPayout(p, false, undefined, "no_account");
    return "failed";
  }
  if (p.gateway === "azampay" && mobile.method !== "mtn") {
    await finishPayout(p, false, undefined, "airtel_needs_pawapay");
    return "failed";
  }

  try {
    const gw =
      p.gateway === "pawapay"
        ? await track("pawapay", () => pawa.createPayout({ payoutId: ref, amount: sentAmount(p), method: mobile.method, phone: mobile.msisdn }))
        : await track("azampay", () => createMtnPayout({ reference: ref, amount: sentAmount(p), phone: mobile.msisdn, name: p.seller?.name ?? p.vet?.full_name ?? "eFarm payout", description: "eFarm payout", idempotencyKey: ref }));
    return await applyPayoutResult(p, gw);
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    if (!switched && mobile.method === "mtn" && canFailOver(error)) {
      const backup = await backupFor(p.gateway);
      if (backup) {
        const next = payoutReference(backup, p.id);
        const backupFee = feeOf(payoutRule(await getSettings(), backup, mobile.method), Number(p.amount));
        const nextFee = Number(p.amount) > backupFee ? backupFee : Number(p.fee);
        await asBackend(`mutation($id: uuid!, $g: String!, $r: String!, $fee: numeric!) { update_payouts_by_pk(pk_columns: { id: $id }, _set: { gateway: $g, merchant_reference: $r, fee: $fee }) { id } }`, { id: p.id, g: backup, r: next, fee: nextFee });
        return submitPayout({ ...p, gateway: backup, fee: nextFee, merchant_reference: next }, next, true);
      }
    }
    // A timeout or a gateway fault may still have sent the money, so it stays "sending" and is checked again. A clear refusal puts it back.
    if (error.retryable) return "processing";
    await finishPayout(p, false, undefined, error.code.slice(0, 60));
    return error.code === "insufficient_balance" || error.code === "insufficient_payable_balance" ? "insufficient" : "failed";
  }
};

/** A payout that has been "sending" this long without the gateway ever accepting it is given up on and put back to approved. */
const GIVE_UP_PAYOUT_MS = 30 * 60_000;

/**
 * Checks a payout that is being sent. If the gateway has never seen it (for example it was busy when we sent it),
 * the same request is sent again under the same key. After half an hour of that it goes back to approved.
 */
export const syncPayoutByReference = async (ref: string): Promise<"paid" | "failed" | "processing" | "none"> => {
  const p = await loadPayout({ merchant_reference: { _eq: ref }, status: { _eq: "processing" } });
  if (!p) return "none";
  try {
    const gw = p.gateway === "pawapay" ? await track("pawapay", () => pawa.getPayout(ref)) : await track("azampay", () => getPayout(ref));
    return await applyPayoutResult(p, gw);
  } catch (error) {
    if (notFound(error)) {
      if (p.processing_started_at && Date.now() - Date.parse(p.processing_started_at) > GIVE_UP_PAYOUT_MS) {
        await finishPayout(p, false, undefined, "not_sent");
        return "failed";
      }
      const result = await submitPayout(p, ref);
      return result === "insufficient" ? "failed" : result;
    }
    if (error instanceof GatewayError) return "processing";
    throw error;
  }
};

export const syncPayout = async (payoutId: string): Promise<"paid" | "failed" | "processing" | "none"> => {
  const p = await loadPayout({ id: { _eq: payoutId } });
  return p?.merchant_reference ? syncPayoutByReference(p.merchant_reference) : "none";
};

export type SendPayoutResult = "sent" | "paid" | "insufficient" | "not-actionable" | "no-account" | "failed" | "unavailable" | "too-large" | "wrong-gateway";

/**
 * Sends an approved mobile money payout through a gateway. The wallet is only debited once the gateway confirms it.
 * `actor` is the admin who sends it, or null when eFarm sends it by itself. `choice` is the gateway the admin picked; without one the
 * gateway taking mobile money now is used (Airtel only goes through PawaPay). Nothing above the platform limit is sent: that is done by hand.
 */
const sendApprovedPayout = async (actor: string | null, payoutId: string, choice?: GatewayId): Promise<SendPayoutResult> => {
  const p = await loadPayout({ id: { _eq: payoutId } });
  if (!p || p.status !== "approved") return "not-actionable";
  if (p.method === "bank") return "not-actionable";

  const settings = await getSettings();
  if (Number(p.amount) > settings.payoutPlatformMax) return "too-large";

  const mobile = mobileOf(p.destination_account ?? p.seller?.user?.phone ?? p.vet?.phone ?? "");
  if (!mobile) return "no-account";

  if (choice === "azampay" && mobile.method === "airtel") return "wrong-gateway";
  const gateway: GatewayId = choice ?? (mobile.method === "airtel" ? "pawapay" : (await pickMobileGateway()).gateway);
  if (gateway === "pawapay" ? !pawa.pawapayConfigured() : !gatewayConfigured()) return "unavailable";

  const ref = payoutReference(gateway, p.id);
  // The fee is what the gateway that sends it charges for this network, so it is worked out now.
  const priced = feeOf(payoutRule(settings, gateway, mobile.method), Number(p.amount));
  const fee = Number(p.amount) > priced ? priced : Number(p.fee);
  try {
    await asBackend(`mutation($id: uuid!, $g: String!, $fee: numeric!) { update_payouts_by_pk(pk_columns: { id: $id }, _set: { gateway: $g, fee: $fee }) { id } }`, { id: p.id, g: gateway, fee });
    await asBackend(
      `mutation($id: uuid!, $actor: uuid, $ref: String!) { start_payout(args: { p_payout: $id, p_actor: $actor, p_reference: $ref }) { id } }`,
      { id: p.id, actor, ref },
    );
  } catch (error) {
    if (error instanceof HasuraError && /insufficient_balance/.test(error.message)) return "insufficient";
    if (error instanceof HasuraError && /payout_not_actionable|payout_not_found/.test(error.message)) return "not-actionable";
    throw error;
  }

  const result = await submitPayout({ ...p, gateway, fee, status: "processing", merchant_reference: ref, processing_started_at: new Date().toISOString() }, ref);
  return result === "paid" ? "paid" : result === "processing" ? "sent" : result;
};

/** An admin sends an approved payout to the owner's mobile money number, through AzamPay or PawaPay. */
export const sendPayout = async (session: Session, payoutId: string, choice?: GatewayId): Promise<SendPayoutResult> => {
  if (session.role !== "admin") return "not-actionable";
  return sendApprovedPayout(session.userId, payoutId, choice);
};
const walletOwner = (session: Session): { seller: string | null; vet: string | null } | undefined =>
  session.role === "seller" && session.sellerId ? { seller: session.sellerId, vet: null } : session.role === "vet" ? { seller: null, vet: session.userId } : undefined;

/** The rule for what a payout to this network costs right now, from the gateway that would send it. Airtel only goes through PawaPay. */
export const payoutFeeRule = async (network: "mtn" | "airtel"): Promise<FeeRule> => {
  const gateway: GatewayId = network === "airtel" ? "pawapay" : (await pickMobileGateway()).gateway;
  return payoutRule(await getSettings(), gateway, network);
};

/** Payout details changed less than this long ago are not trusted for an automatic payout: an admin looks at it first. */
const AUTO_PAYOUT_DETAILS_AGE_MS = 24 * 60 * 60_000;

/**
 * A small mobile money payout is approved and sent at once, with no admin. It only happens when the amount is under the automatic limit
 * and the platform limit, the details were not changed in the last day, and a gateway is ready. In every other case, or if sending fails,
 * the payout simply waits for an admin, who can approve it and choose the gateway or pay by hand.
 */
const sendAutomatically = async (payoutId: string, saved: PayoutAccount, mobile: { method: "mtn" | "airtel" } | undefined, amount: number): Promise<void> => {
  try {
    if (!mobile || saved.method !== "mobile_money") return;
    const settings = await getSettings();
    if (amount >= settings.payoutAutoBelow || amount > settings.payoutPlatformMax) return;
    if (Date.now() - Date.parse(saved.updatedAt) < AUTO_PAYOUT_DETAILS_AGE_MS) return;
    await asBackend(`mutation($id: uuid!) { decide_payout(args: { p_payout: $id, p_actor: null, p_decision: "approve" }) { id } }`, { id: payoutId });
    await sendApprovedPayout(null, payoutId);
  } catch (error) {
    console.error("An automatic payout could not be sent, so it waits for an admin", error instanceof Error ? error.message : error);
  }
};

/** A seller or vet asks to be paid out, to the details saved in their settings. The database makes sure it is never more than their wallet has free. */
export const requestPayout = async (session: Session | null, raw: unknown): Promise<PayoutRequestResult> => {
  const owner = session && walletOwner(session);
  if (!owner) return { ok: false, error: "Only sellers and vets have a wallet to pay out." };
  const parsed = payoutRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, field: "amount" };

  const saved = await getPayoutAccount(session.userId);
  if (!saved) return { ok: false, error: "Add where you want to be paid in Settings first.", field: "details" };
  const mobile = saved.method === "mobile_money" ? mobileOf(saved.mobileNumber ?? "") : undefined;
  if (saved.method === "mobile_money" && !mobile) return { ok: false, error: "The mobile money number in your payout details is not valid. Update it in Settings.", field: "details" };

  const minimum = (await getSettings()).payoutMin;
  if (parsed.data.amount < minimum) return { ok: false, error: `The smallest payout is ${minimum.toLocaleString("en-US")}.`, field: "amount" };
  // A bank transfer is sent by eFarm's team by hand, so there is no gateway fee to show.
  const fee = mobile ? feeOf(await payoutFeeRule(mobile.method), parsed.data.amount) : 0;
  if (parsed.data.amount <= fee) return { ok: false, error: `The payout fee is RWF ${fee.toLocaleString("en-US")}. Ask for more than that.`, field: "amount" };
  try {
    const created = await asBackend<{ request_payout: { id: string }[] }>(
      `mutation($s: uuid, $v: uuid, $amount: numeric!, $account: String!) { request_payout(args: { p_seller: $s, p_vet: $v, p_amount: $amount, p_account: $account }) { id } }`,
      { s: owner.seller, v: owner.vet, amount: parsed.data.amount, account: mobile ? mobile.msisdn : describePayoutAccount(saved) },
    );
    const id = created.request_payout[0].id;
    // The fee and the details are fixed when the request is made, so the person is paid exactly what they were shown, where they said.
    await asBackend(`mutation($id: uuid!, $fee: numeric!, $method: String!, $bank: jsonb) { update_payouts_by_pk(pk_columns: { id: $id }, _set: { fee: $fee, method: $method, bank_details: $bank }) { id } }`, {
      id,
      fee,
      method: saved.method,
      bank: saved.method === "bank" ? { accountName: saved.accountName, bankName: saved.bankName, bankCountry: saved.bankCountry, accountNumber: saved.accountNumber, swiftCode: saved.swiftCode, branch: saved.branch } : null,
    });
    notifyPayout(id, "requested");
    await sendAutomatically(id, saved, mobile, parsed.data.amount);
    return { ok: true };
  } catch (error) {
    if (error instanceof HasuraError && /insufficient_balance/.test(error.message)) return { ok: false, error: "That is more than your wallet has free to pay out.", field: "amount" };
    throw error;
  }
};

export interface MyPayouts {
  /** Wallet balance not yet claimed by a payout. */
  requestable: number;
  /** What a payout costs right now, by network, so the person sees what they will receive. */
  fees: { mtn: FeeRule; airtel: FeeRule };
  /** The smallest amount that can be asked for. */
  minAmount: number;
  /** Mobile money payouts below this amount are sent at once. */
  autoBelow: number;
  saved?: { method: "mobile_money" | "bank"; label: string; network?: "mtn" | "airtel" };
  recent: { id: string; amount: number; fee: number; status: PayoutRow["status"]; requestedAt: string; account?: string; method: "mobile_money" | "bank"; failure?: string }[];
}

export const getMyPayouts = async (session: Session): Promise<MyPayouts> => {
  const owner = walletOwner(session);
  if (!owner) return { requestable: 0, fees: { mtn: { flat: 0, rate: 0 }, airtel: { flat: 0, rate: 0 } }, minAmount: 0, autoBelow: 0, recent: [] };
  const ownerWhere = owner.seller ? { seller_id: { _eq: owner.seller } } : { vet_id: { _eq: owner.vet } };
  const data = await asBackend<{
    wallet_transactions_aggregate: { aggregate: { sum: { amount: string | number | null } | null } };
    payouts: { id: string; amount: string | number; fee: string | number; method: "mobile_money" | "bank"; status: PayoutRow["status"]; requested_at: string; destination_account: string | null; failure_code: string | null }[];
  }>(
    `query($w: wallet_transactions_bool_exp!, $p: payouts_bool_exp!) {
      wallet_transactions_aggregate(where: { _and: [$w, { status: { _eq: "completed" } }] }) { aggregate { sum { amount } } }
      payouts(where: $p, order_by: { requested_at: desc }, limit: 10) { id amount fee method status requested_at destination_account failure_code }
    }`,
    { w: ownerWhere, p: ownerWhere },
  );
  const saved = await getPayoutAccount(session.userId);
  const balance = Number(data.wallet_transactions_aggregate.aggregate.sum?.amount ?? 0);
  const open = data.payouts.filter((p) => ["pending", "approved", "processing"].includes(p.status)).reduce((n, p) => n + Number(p.amount), 0);
  return {
    requestable: Math.max(0, balance - open),
    fees: { mtn: await payoutFeeRule("mtn"), airtel: await payoutFeeRule("airtel") },
    minAmount: (await getSettings()).payoutMin,
    autoBelow: (await getSettings()).payoutAutoBelow,
    saved: saved ? { method: saved.method, label: describePayoutAccount(saved), network: saved.mobileNetwork } : undefined,
    recent: data.payouts.map((p) => ({ id: p.id, amount: Number(p.amount), fee: Number(p.fee), method: p.method, status: p.status, requestedAt: p.requested_at, account: p.destination_account ?? undefined, failure: p.failure_code ?? undefined })),
  };
};

/* ---------- For the admin ---------- */

/** Payments that are being returned to the customer, or whose return failed and needs a person. */
export const listRefundsNeedingAttention = async (session: Session): Promise<GatewayRefund[]> => {
  if (session.role !== "admin") return [];
  const data = await asBackend<{ payment_attempts: AttemptRow[] }>(
    `{ payment_attempts(where: { refund_status: { _in: ["pending", "failed"] } }, order_by: { created_at: desc }, limit: 100) { ${attemptFields} } }`,
  );
  return data.payment_attempts.map((a) => ({
    id: a.id, reference: a.order?.order_number ?? a.booking?.booking_number ?? a.merchant_reference, method: a.method, amount: Number(a.amount),
    status: a.refund_status === "failed" ? "failed" : "pending", note: a.refund_note ?? undefined,
  }));
};

/** An admin tries a refund again, or checks one that is still on its way. */
export const retryRefund = async (session: Session, id: string): Promise<boolean> => {
  if (session.role !== "admin" || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const a = await findAttempt({ id: { _eq: id }, refund_status: { _in: ["pending", "failed"] }, status: { _eq: "succeeded" } });
  if (!a) return false;
  const next = await refundAttempt(a.refund_status === "failed" ? { ...a, refund_reference: null } : a);
  return next.refund_status !== "failed";
};
