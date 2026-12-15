import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The AzamPay Rwanda gateway: MTN Mobile Money and card payments in, MTN payouts out.
 * Only the server talks to it. The credentials come from the environment and are never logged or sent to the browser.
 *
 * - MTN collections and payouts use the v3 API (base URL from AZAMPAY_API_BASE_URL).
 * - Card payments use the v2 API on the same host.
 * - Airtel Money is not offered by AzamPay Rwanda yet, so it cannot be charged here.
 */

export class GatewayError extends Error {
  constructor(
    /** AzamPay's stable error code when it gave one, otherwise a short code of ours. */
    readonly code: string,
    message: string,
    readonly status: number,
    /** True when asking again with the same idempotency key can succeed later. */
    readonly retryable = false,
  ) {
    super(message);
    this.name = "GatewayError";
  }
}

/** What the gateway said, in our own words. `review` is not final: AzamPay is still checking it. */
export type GatewayStatus = "pending" | "succeeded" | "failed" | "expired" | "cancelled" | "review";

export interface GatewayPayment {
  pgReference: string;
  status: GatewayStatus;
  /** The gateway's own wording of the status, kept for support. */
  rawStatus: string;
  amount?: number;
  failureCode?: string;
  checkoutUrl?: string;
  expiresAt?: string;
}

const config = () => {
  const { AZAMPAY_TOKEN_URL: tokenUrl, AZAMPAY_API_BASE_URL: apiBase, AZAMPAY_APP_NAME: appName, AZAMPAY_CLIENT_ID: clientId, AZAMPAY_CLIENT_SECRET: clientSecret } = process.env;
  if (!tokenUrl || !apiBase || !appName || !clientId || !clientSecret) throw new GatewayError("not_configured", "The payment gateway is not set up.", 503);
  return { tokenUrl, apiBase: apiBase.replace(/\/+$/, ""), appName, clientId, clientSecret };
};

export const gatewayConfigured = (): boolean => {
  try {
    config();
    return true;
  } catch {
    return false;
  }
};

/* ---------- Token ---------- */

let cached: { token: string; until: number } | undefined;

const fetchToken = async (): Promise<string> => {
  const c = config();
  const res = await fetch(c.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appName: c.appName, clientId: c.clientId, clientSecret: c.clientSecret }),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  }).catch(() => undefined);
  const body = (await res?.json().catch(() => undefined)) as { data?: { accessToken?: string; expire?: string } } | undefined;
  const token = body?.data?.accessToken;
  if (!res || !res.ok || !token) throw new GatewayError("auth_failed", "Could not sign in to the payment gateway.", 502);
  const expires = body?.data?.expire ? Date.parse(body.data.expire) : NaN;
  // Renew a minute early. Without a usable expiry, keep it for ten minutes.
  cached = { token, until: Number.isFinite(expires) ? expires - 60_000 : Date.now() + 600_000 };
  return token;
};

const getToken = async (): Promise<string> => (cached && cached.until > Date.now() ? cached.token : fetchToken());

/* ---------- Requests ---------- */

const v3Base = () => config().apiBase;
const v2Base = () => config().apiBase.replace(/\/api\/v3\/rw$/, "/api/v2/rw");

interface Call {
  url: string;
  method?: "GET" | "POST";
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
}

/** One authenticated call. A rejected token is renewed once. Anything that is not a 2xx becomes a GatewayError. */
const call = async <T>({ url, method = "GET", body, idempotencyKey, timeoutMs = 30_000 }: Call): Promise<T> => {
  const send = async (token: string) =>
    fetch(url, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });

  let res: Response;
  try {
    res = await send(await getToken());
    if (res.status === 401) {
      cached = undefined;
      res = await send(await fetchToken());
    }
  } catch (error) {
    if (error instanceof GatewayError) throw error;
    throw new GatewayError("unreachable", "The payment gateway did not answer.", 504, true);
  }

  const json = (await res.json().catch(() => undefined)) as { success?: boolean; message?: string; data?: T; error?: { code?: string; retryable?: boolean } } | undefined;
  if (!res.ok || json?.success === false) {
    const code = json?.error?.code ?? (res.status === 409 ? "duplicate" : res.status === 404 ? "not_found" : `http_${res.status}`);
    throw new GatewayError(code, json?.message ?? "The payment gateway refused the request.", res.status, json?.error?.retryable ?? res.status >= 500);
  }
  return json?.data as T;
};

/* ---------- Reading the answers ---------- */

const v3Status = (s: string | undefined): GatewayStatus => {
  switch (s) {
    case "succeeded": return "succeeded";
    case "failed": return "failed";
    case "requires_review": return "review";
    default: return "pending";
  }
};

interface V3Object {
  pgReferenceId: string;
  status: string;
  amount?: number;
  failureCode?: string | null;
}

const fromV3 = (o: V3Object): GatewayPayment => ({
  pgReference: o.pgReferenceId,
  status: v3Status(o.status),
  rawStatus: o.status,
  amount: o.amount === undefined ? undefined : Number(o.amount),
  failureCode: o.failureCode ?? undefined,
});

interface V2Object {
  pgReferenceId: string;
  transactionStatus?: string;
  paymentStatus?: string;
  amount?: number | string;
  checkoutUrl?: string;
  expiresAt?: string;
}

const fromV2 = (o: V2Object): GatewayPayment => {
  const payment = o.paymentStatus ?? "";
  const status: GatewayStatus =
    o.transactionStatus === "success" ? "succeeded"
    : payment === "expired" ? "expired"
    : payment === "cancelled" ? "cancelled"
    : o.transactionStatus === "failure" || payment === "failed" ? "failed"
    : "pending";
  return {
    pgReference: o.pgReferenceId,
    status,
    rawStatus: `${o.transactionStatus ?? ""}/${payment}`,
    amount: o.amount === undefined ? undefined : Number(o.amount),
    failureCode: status === "failed" || status === "expired" || status === "cancelled" ? payment || "failed" : undefined,
    checkoutUrl: o.checkoutUrl,
    expiresAt: o.expiresAt,
  };
};

/* ---------- MTN Mobile Money collections (v3) ---------- */

export const createMtnCollection = async (p: { reference: string; amount: number; phone: string; name: string; description: string; idempotencyKey: string }): Promise<GatewayPayment> =>
  fromV3(
    await call<V3Object>({
      url: `${v3Base()}/collections`,
      method: "POST",
      idempotencyKey: p.idempotencyKey,
      body: { merchantReference: p.reference, amount: p.amount, currency: "RWF", rail: "mtn", payer: { account: p.phone, name: p.name }, description: p.description },
    }),
  );

export const getMtnCollection = async (reference: string): Promise<GatewayPayment> =>
  fromV3(await call<V3Object>({ url: `${v3Base()}/collections/by-merchant-reference/${encodeURIComponent(reference)}` }));

/* ---------- Card payments (v2) ---------- */

export const createCardPayment = async (p: {
  reference: string;
  amount: number;
  description: string;
  customer: { name: string; email: string; phone?: string };
  returnUrl?: string;
  cancelUrl?: string;
  idempotencyKey: string;
}): Promise<GatewayPayment> =>
  fromV2(
    await call<V2Object>({
      url: `${v2Base()}/payments`,
      method: "POST",
      idempotencyKey: p.idempotencyKey,
      body: {
        provider: "card",
        currencyCode: "RWF",
        amount: String(p.amount),
        referenceId: p.reference,
        description: p.description,
        customer: p.customer,
        ...(p.returnUrl ? { returnUrl: p.returnUrl } : {}),
        ...(p.cancelUrl ? { cancelUrl: p.cancelUrl } : {}),
      },
    }),
  );

export const getCardPayment = async (pgReference: string): Promise<GatewayPayment> =>
  fromV2(await call<V2Object>({ url: `${v2Base()}/payments/${encodeURIComponent(pgReference)}?provider=card` }));

export const cancelCardPayment = async (pgReference: string): Promise<void> => {
  await call<unknown>({ url: `${v2Base()}/payments/${encodeURIComponent(pgReference)}/cancel`, method: "POST", body: {} });
};

/** Returns a paid card payment to the customer's card, all of it. */
export const refundCardPayment = async (pgReference: string, refundReference: string, reason: string, amount?: number): Promise<{ status: "succeeded" | "pending" | "failed" }> => {
  const data = await call<{ status?: string; refundStatus?: string }>({
    url: `${v2Base()}/payments/${encodeURIComponent(pgReference)}/refunds`,
    method: "POST",
    body: { refundReference, reason, ...(amount ? { amount: String(amount) } : {}) },
  });
  const s = (data?.status ?? data?.refundStatus ?? "").toLowerCase();
  return { status: /succe/.test(s) ? "succeeded" : /fail|reject|declin/.test(s) ? "failed" : "pending" };
};

/* ---------- MTN payouts (v3) ---------- */

export const createMtnPayout = async (p: { reference: string; amount: number; phone: string; name: string; description: string; idempotencyKey: string }): Promise<GatewayPayment> =>
  fromV3(
    await call<V3Object>({
      url: `${v3Base()}/payouts`,
      method: "POST",
      idempotencyKey: p.idempotencyKey,
      // A payout can wait up to about 30 seconds longer while money is moved, so the timeout is generous.
      timeoutMs: 75_000,
      body: { merchantReference: p.reference, amount: p.amount, currency: "RWF", rail: "mtn", beneficiary: { account: p.phone, name: p.name }, description: p.description },
    }),
  );

export const getPayout = async (reference: string): Promise<GatewayPayment> =>
  fromV3(await call<V3Object>({ url: `${v3Base()}/payouts/by-merchant-reference/${encodeURIComponent(reference)}` }));

/* ---------- Monitoring ---------- */

export interface AzampayBalance {
  currency: string;
  available: number;
  pending: number;
  payable: number;
}

/**
 * A live check of the gateway: a fresh sign-in, then a read of the balances. The sign-in must work. The balances are a bonus,
 * so a missing permission on them is not an outage, but a gateway fault is.
 */
export const probeAzampay = async (): Promise<{ balances?: AzampayBalance[] }> => {
  cached = undefined;
  await getToken();
  try {
    return { balances: await call<AzampayBalance[]>({ url: `${v3Base()}/balances`, timeoutMs: 8000 }) };
  } catch (error) {
    if (error instanceof GatewayError && error.retryable) throw error;
    return {};
  }
};

/* ---------- Webhooks (Standard Webhooks) ---------- */

/**
 * Checks a webhook's signature over the raw body. A forged or replayed call is refused.
 * The header can carry several signatures, and any one that matches is enough.
 */
export const verifyWebhook = (headers: Headers, rawBody: string): boolean => {
  const secret = process.env.AZAMPAY_WEBHOOK_SECRET;
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!secret || !id || !timestamp || !signatures) return false;
  if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest("base64");
  return signatures.split(" ").some((part) => {
    const signature = part.split(",")[1] ?? "";
    return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  });
};
