import "server-only";
import { GatewayError, type GatewayPayment, type GatewayStatus } from "@/server/azampay";

/**
 * The PawaPay gateway: the backup for MTN and Airtel mobile money (collections, payouts and refunds).
 * It is used while AzamPay is down, or when an admin switches to it. Only the server talks to it, and the API token
 * comes from the environment. Every id sent to PawaPay is a UUID we create and store first, so a payment can always be found again.
 */

const envToken = () => (process.env.PAWAPAY_API_TOKEN || process.env.PAWAPAY_API_KEY)?.trim();
const envBase = () => process.env.PAWAPAY_API_BASE_URL?.trim().replace(/\/+$/, "").replace(/\/v\d+$/, "");

const config = () => {
  const token = envToken();
  const base = envBase() || "https://api.sandbox.pawapay.io";
  if (!token) throw new GatewayError("not_configured", "PawaPay is not set up.", 503);
  return { token, base };
};

export const pawapayConfigured = (): boolean => !!envToken();

/** PawaPay's name for each mobile money in Rwanda. */
export const pawaProvider = { mtn: "MTN_MOMO_RWA", airtel: "AIRTEL_RWA" } as const;

/** Failure codes that mean "try again later", as opposed to a request that will never work. */
const RETRYABLE = new Set(["PROVIDER_TEMPORARILY_UNAVAILABLE", "TEMPORARILY_UNAVAILABLE", "UNKNOWN_ERROR", "SERVICE_UNAVAILABLE"]);

interface Failure {
  failureCode?: string;
  failureMessage?: string;
}

const call = async <T>(path: string, init: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number } = {}): Promise<T> => {
  const { token, base } = config();
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(init.timeoutMs ?? 30_000),
      cache: "no-store",
    });
  } catch {
    throw new GatewayError("unreachable", "PawaPay did not answer.", 504, true);
  }

  const json = (await res.json().catch(() => undefined)) as (T & { status?: string; failureReason?: Failure; rejectionReason?: { rejectionCode?: string; rejectionMessage?: string } }) | undefined;
  if (res.status === 401 || res.status === 403) throw new GatewayError("auth_failed", "PawaPay refused the API token.", res.status);
  if (res.status >= 500) throw new GatewayError(`http_${res.status}`, "PawaPay had a problem.", res.status, true);

  // A request can be answered with a REJECTED status, in a 200 or a 400. It carries the reason in a failureReason or a rejectionReason.
  if (json?.status === "REJECTED" || (!res.ok && json)) {
    const code = json?.failureReason?.failureCode ?? json?.rejectionReason?.rejectionCode ?? `http_${res.status}`;
    throw new GatewayError(code, json?.failureReason?.failureMessage ?? json?.rejectionReason?.rejectionMessage ?? "PawaPay refused the request.", res.status === 200 ? 422 : res.status, RETRYABLE.has(code));
  }
  if (!res.ok) throw new GatewayError(`http_${res.status}`, "PawaPay refused the request.", res.status);
  return json as T;
};

const statusOf = (s: string | undefined): GatewayStatus => {
  switch (s) {
    case "COMPLETED": return "succeeded";
    case "FAILED": return "failed";
    case "IN_RECONCILIATION": return "review";
    default: return "pending";
  }
};

interface SearchResult {
  status?: "FOUND" | "NOT_FOUND";
  data?: { status?: string; amount?: string; failureReason?: Failure };
}

const fromSearch = (id: string, r: SearchResult): GatewayPayment => {
  if (r.status === "NOT_FOUND" || !r.data) throw new GatewayError("not_found", "PawaPay has no record of that payment.", 404);
  const status = statusOf(r.data.status);
  return {
    pgReference: id,
    status,
    rawStatus: r.data.status ?? "",
    amount: r.data.amount === undefined ? undefined : Number(r.data.amount),
    failureCode: status === "failed" ? r.data.failureReason?.failureCode ?? "UNSPECIFIED_FAILURE" : undefined,
  };
};

const accepted = (id: string, status: string | undefined): GatewayPayment => ({ pgReference: id, status: "pending", rawStatus: status ?? "ACCEPTED" });

const payer = (provider: string, phone: string) => ({ type: "MMO", accountDetails: { phoneNumber: phone, provider } });

/* ---------- Deposits (collections) ---------- */

export const createDeposit = async (p: { depositId: string; amount: number; method: "mtn" | "airtel"; phone: string }): Promise<GatewayPayment> => {
  const r = await call<{ status?: string }>("/v2/deposits", {
    method: "POST",
    body: { depositId: p.depositId, amount: String(p.amount), currency: "RWF", payer: payer(pawaProvider[p.method], p.phone), customerMessage: "eFarm payment" },
  });
  return accepted(p.depositId, r.status);
};

export const getDeposit = async (depositId: string): Promise<GatewayPayment> => fromSearch(depositId, await call<SearchResult>(`/v2/deposits/${encodeURIComponent(depositId)}`));

/* ---------- Payouts (disbursements) ---------- */

export const createPayout = async (p: { payoutId: string; amount: number; method: "mtn" | "airtel"; phone: string }): Promise<GatewayPayment> => {
  const r = await call<{ status?: string }>("/v2/payouts", {
    method: "POST",
    body: { payoutId: p.payoutId, amount: String(p.amount), currency: "RWF", recipient: payer(pawaProvider[p.method], p.phone), customerMessage: "eFarm payout" },
  });
  return accepted(p.payoutId, r.status);
};

export const getPayout = async (payoutId: string): Promise<GatewayPayment> => fromSearch(payoutId, await call<SearchResult>(`/v2/payouts/${encodeURIComponent(payoutId)}`));

/* ---------- Refunds ---------- */

/** Returns the whole of a completed deposit to the wallet that paid. */
export const createRefund = async (p: { refundId: string; depositId: string; amount: number }): Promise<GatewayPayment> => {
  const r = await call<{ status?: string }>("/v2/refunds", { method: "POST", body: { refundId: p.refundId, depositId: p.depositId, amount: String(p.amount), currency: "RWF" } });
  return accepted(p.refundId, r.status);
};

export const getRefund = async (refundId: string): Promise<GatewayPayment> => fromSearch(refundId, await call<SearchResult>(`/v2/refunds/${encodeURIComponent(refundId)}`));

/* ---------- Monitoring ---------- */

export type ProviderState = "OPERATIONAL" | "DELAYED" | "CLOSED";
/** What PawaPay says about MTN and Airtel in Rwanda right now, per kind of operation. */
export type RwandaAvailability = Record<string, Partial<Record<"DEPOSIT" | "PAYOUT" | "REFUND", ProviderState>>>;

export const getRwandaAvailability = async (): Promise<RwandaAvailability> => {
  const r = await call<{ country: string; providers: { provider: string; operationTypes: Record<string, ProviderState> | { operationType: string; status: ProviderState }[] }[] }[]>("/v2/availability?country=RWA");
  const rwanda = Array.isArray(r) ? r.find((c) => c.country === "RWA") : undefined;
  const out: RwandaAvailability = {};
  for (const prov of rwanda?.providers ?? []) {
    out[prov.provider] = {};
    // The live API sends an object keyed by operation; older documentation shows a list.
    const ops: [string, ProviderState][] = Array.isArray(prov.operationTypes) ? prov.operationTypes.map((o) => [o.operationType, o.status]) : Object.entries(prov.operationTypes ?? {});
    for (const [type, status] of ops) {
      if (type === "DEPOSIT" || type === "PAYOUT" || type === "REFUND") out[prov.provider][type] = status;
    }
  }
  return out;
};
