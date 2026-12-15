import "server-only";
import { gatewayNames, type GatewayId, type PaymentOptions } from "@/lib/payments";
import type { MoneyResult } from "@/lib/finance";
import { GatewayError, gatewayConfigured as azampayConfigured, probeAzampay, type AzampayBalance } from "@/server/azampay";
import { pawapayConfigured, getRwandaAvailability, type RwandaAvailability } from "@/server/pawapay";
import { confirmPassword } from "@/server/dal/reauth";
import { asBackend } from "@/server/hasura";
import type { Session } from "@/server/session";

/**
 * Which payment gateway is healthy, and which one mobile money goes through.
 *
 * AzamPay is the primary gateway and the only one for cards. PawaPay is the backup for MTN and Airtel mobile money.
 * In "auto" mode payments go through AzamPay until it has failed three times in a row, and then through PawaPay until
 * AzamPay answers again. An admin can also force either one. A payment always stays with the gateway that took it.
 */

export type GatewayMode = "auto" | "azampay" | "pawapay";
export const gatewayModes: GatewayMode[] = ["auto", "azampay", "pawapay"];

const configured = (g: GatewayId): boolean => (g === "azampay" ? azampayConfigured() : pawapayConfigured());

interface HealthRow {
  gateway: GatewayId;
  checked_at: string;
  healthy: boolean;
  latency_ms: number | null;
  consecutive_failures: number;
  last_ok_at: string | null;
  last_failure_at: string | null;
  last_note: string | null;
  detail: { providers?: RwandaAvailability; balances?: AzampayBalance[] } | null;
}

const healthFields = "gateway checked_at healthy latency_ms consecutive_failures last_ok_at last_failure_at last_note detail";

const loadHealth = async (): Promise<Partial<Record<GatewayId, HealthRow>>> => {
  const data = await asBackend<{ gateway_health: HealthRow[] }>(`{ gateway_health { ${healthFields} } }`);
  return Object.fromEntries(data.gateway_health.map((h) => [h.gateway, h]));
};

const loadMode = async (): Promise<GatewayMode> => {
  const data = await asBackend<{ gateway_settings: { mode: GatewayMode }[] }>(`{ gateway_settings(limit: 1) { mode } }`);
  return data.gateway_settings[0]?.mode ?? "auto";
};

/* ---------- Recording what happens ---------- */

export const recordCheck = async (gateway: GatewayId, ok: boolean, latencyMs: number | undefined, note: string | undefined, source: "probe" | "payment", detail?: HealthRow["detail"]): Promise<void> => {
  await asBackend(
    `mutation($g: String!, $ok: Boolean!, $l: Int, $n: String, $s: String!, $d: jsonb) { record_gateway_check(args: { p_gateway: $g, p_ok: $ok, p_latency: $l, p_note: $n, p_source: $s, p_detail: $d }) { gateway } }`,
    { g: gateway, ok, l: latencyMs ?? null, n: note ?? null, s: source, d: detail ?? null },
  ).catch(() => undefined);
};

/** Errors that say the gateway itself is in trouble, as opposed to a request that was simply wrong. */
export const isOutage = (error: unknown): boolean =>
  error instanceof GatewayError && error.code !== "not_configured" && (error.retryable || error.status >= 500 || error.code === "unreachable" || error.code === "auth_failed");

/** Runs one call to a gateway and remembers how it went, so real payments are the best monitor there is. */
export const track = async <T>(gateway: GatewayId, work: () => Promise<T>): Promise<T> => {
  const started = Date.now();
  try {
    const result = await work();
    await recordCheck(gateway, true, Date.now() - started, undefined, "payment");
    return result;
  } catch (error) {
    if (error instanceof GatewayError && error.code !== "not_configured") {
      // A refused request means the gateway answered, so it counts as up. Only trouble on its side counts as down.
      await recordCheck(gateway, !isOutage(error), Date.now() - started, isOutage(error) ? `${error.code}: ${error.message}` : undefined, "payment");
    }
    throw error;
  }
};

/* ---------- Active checks ---------- */

/** Checks a gateway now: can we sign in, and what does it say about itself. */
export const probeGateway = async (gateway: GatewayId): Promise<void> => {
  if (!configured(gateway)) return;
  const started = Date.now();
  try {
    const detail: HealthRow["detail"] = {};
    if (gateway === "azampay") detail.balances = (await probeAzampay()).balances;
    else detail.providers = await getRwandaAvailability();
    await recordCheck(gateway, true, Date.now() - started, undefined, "probe", detail);
  } catch (error) {
    const note = error instanceof GatewayError ? `${error.code}: ${error.message}` : "The check failed.";
    await recordCheck(gateway, false, Date.now() - started, note, "probe");
  }
};

const STALE_MS = 3 * 60_000;

/* ---------- Choosing a gateway ---------- */

export interface Route {
  gateway: GatewayId;
  /** Why this one: a person chose it, it is the normal one, or the normal one is down. */
  reason: "forced" | "primary" | "failover" | "only";
}

const isHealthy = (h: HealthRow | undefined): boolean => !h || h.healthy;

/** Which gateway takes mobile money now. */
export const pickMobileGateway = async (): Promise<Route> => {
  const [mode, health0] = await Promise.all([loadMode(), loadHealth()]);
  let health = health0;
  const az = configured("azampay");
  const pw = configured("pawapay");

  if (mode === "pawapay" && pw) return { gateway: "pawapay", reason: "forced" };
  if (mode === "azampay" && az) return { gateway: "azampay", reason: "forced" };
  if (!az && pw) return { gateway: "pawapay", reason: "only" };
  if (!az) return { gateway: "azampay", reason: "only" };

  // In auto mode, a primary gateway nobody has looked at for a while is checked first.
  if (pw && (!health.azampay || Date.now() - Date.parse(health.azampay.checked_at) > STALE_MS)) {
    await probeGateway("azampay");
    health = await loadHealth();
  }
  if (isHealthy(health.azampay)) return { gateway: "azampay", reason: "primary" };
  if (pw && isHealthy(health.pawapay)) return { gateway: "pawapay", reason: "failover" };
  return { gateway: "azampay", reason: "primary" };
};

/** The other gateway for mobile money, when there is one that can take over right now. */
export const backupFor = async (gateway: GatewayId): Promise<GatewayId | undefined> => {
  const other: GatewayId = gateway === "azampay" ? "pawapay" : "azampay";
  if (!configured(other)) return undefined;
  const [mode, health] = await Promise.all([loadMode(), loadHealth()]);
  return mode === "auto" && isHealthy(health[other]) ? other : undefined;
};

/** Whether PawaPay can take Airtel right now. Airtel only goes through PawaPay. */
const airtelAvailable = async (): Promise<boolean> => {
  if (!configured("pawapay")) return false;
  const health = await loadHealth();
  const open = health.pawapay?.detail?.providers?.AIRTEL_RWA?.DEPOSIT;
  return isHealthy(health.pawapay) && open !== "CLOSED";
};

export const getPaymentOptions = async (): Promise<PaymentOptions> => {
  const [route, airtel, health] = await Promise.all([pickMobileGateway(), airtelAvailable(), loadHealth()]);
  const unavailable: PaymentOptions["unavailable"] = {};
  if (!airtel) unavailable.airtel = "Not available right now";
  if (!configured("azampay") || !isHealthy(health.azampay)) unavailable.card = "Not available right now";
  if (route.gateway === "azampay" && !configured("azampay")) unavailable.mtn = "Not available right now";
  return { mobileGateway: route.gateway, unavailable };
};

/* ---------- For the admin ---------- */

export type GatewayStatusLabel = "operational" | "degraded" | "down" | "not_configured" | "unknown";

export interface GatewayCard {
  id: GatewayId;
  name: string;
  role: "primary" | "backup";
  configured: boolean;
  status: GatewayStatusLabel;
  checkedAt?: string;
  latencyMs?: number;
  failures: number;
  lastOkAt?: string;
  lastFailureAt?: string;
  note?: string;
  /** What this gateway does for eFarm. */
  does: string[];
  providers?: RwandaAvailability;
  balance?: { available: number; payable: number };
  recent: { ok: boolean; at: string; latencyMs?: number; source: "probe" | "payment" }[];
  last24h: { total: number; succeeded: number; failed: number };
}

export interface EnvStatus {
  gateway: GatewayId | "both";
  name: string;
  required: boolean;
  set: boolean;
  hint: string;
}

export interface GatewayMonitor {
  mode: GatewayMode;
  active: GatewayId;
  activeReason: Route["reason"];
  gateways: GatewayCard[];
  env: EnvStatus[];
}

const envSet = (name: string) => !!process.env[name]?.trim();

export const getGatewayMonitor = async (session: Session): Promise<GatewayMonitor | null> => {
  if (session.role !== "admin") return null;

  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const [route, mode, health, checks, attempts] = await Promise.all([
    pickMobileGateway(),
    loadMode(),
    loadHealth(),
    asBackend<{ gateway_checks: { gateway: GatewayId; ok: boolean; checked_at: string; latency_ms: number | null; source: "probe" | "payment" }[] }>(
      `{ gateway_checks(order_by: { checked_at: desc }, limit: 120) { gateway ok checked_at latency_ms source } }`,
    ),
    asBackend<{ payment_attempts: { gateway: GatewayId; status: string }[] }>(
      `query($since: timestamptz!) { payment_attempts(where: { created_at: { _gte: $since } }, limit: 5000) { gateway status } }`,
      { since },
    ),
  ]);

  const card = (id: GatewayId): GatewayCard => {
    const h = health[id];
    const isConfigured = configured(id);
    const providers = h?.detail?.providers;
    const closed = providers ? Object.values(providers).some((p) => p.DEPOSIT === "CLOSED") : false;
    const status: GatewayStatusLabel = !isConfigured ? "not_configured" : !h ? "unknown" : !h.healthy ? "down" : h.consecutive_failures > 0 || closed ? "degraded" : "operational";
    const rows = attempts.payment_attempts.filter((a) => a.gateway === id);
    const balance = h?.detail?.balances?.find((b) => b.currency === "RWF");
    return {
      id,
      name: gatewayNames[id],
      role: id === "azampay" ? "primary" : "backup",
      configured: isConfigured,
      status,
      checkedAt: h?.checked_at,
      latencyMs: h?.latency_ms ?? undefined,
      failures: h?.consecutive_failures ?? 0,
      lastOkAt: h?.last_ok_at ?? undefined,
      lastFailureAt: h?.last_failure_at ?? undefined,
      note: h?.last_note ?? undefined,
      does: id === "azampay" ? ["Card payments (Visa, Mastercard)", "MTN collections and payouts", "Card refunds"] : ["MTN and Airtel collections", "MTN and Airtel payouts", "Refunds to the wallet that paid"],
      providers,
      balance: balance ? { available: balance.available, payable: balance.payable } : undefined,
      recent: checks.gateway_checks.filter((c) => c.gateway === id).slice(0, 30).map((c) => ({ ok: c.ok, at: c.checked_at, latencyMs: c.latency_ms ?? undefined, source: c.source })),
      last24h: { total: rows.length, succeeded: rows.filter((r) => r.status === "succeeded").length, failed: rows.filter((r) => ["failed", "expired", "cancelled"].includes(r.status)).length },
    };
  };

  return {
    mode,
    active: route.gateway,
    activeReason: route.reason,
    gateways: [card("azampay"), card("pawapay")],
    env: [
      { gateway: "azampay", name: "AZAMPAY_CLIENT_SECRET", required: true, set: envSet("AZAMPAY_CLIENT_SECRET"), hint: "With AZAMPAY_TOKEN_URL, AZAMPAY_API_BASE_URL, AZAMPAY_APP_NAME, AZAMPAY_CLIENT_ID and AZAMPAY_WEBHOOK_SECRET" },
      { gateway: "pawapay", name: "PAWAPAY_API_TOKEN", required: true, set: envSet("PAWAPAY_API_TOKEN") || envSet("PAWAPAY_API_KEY"), hint: "The API token from the PawaPay Dashboard (PAWAPAY_API_KEY works too)" },
      { gateway: "pawapay", name: "PAWAPAY_API_BASE_URL", required: false, set: envSet("PAWAPAY_API_BASE_URL"), hint: "https://api.sandbox.pawapay.io for testing, https://api.pawapay.io when live. Sandbox is used when empty. The old https://api.pawapay.com/v1 address does not work with this integration" },
      { gateway: "both", name: "CRON_SECRET", required: false, set: envSet("CRON_SECRET"), hint: "Lets a scheduler call /api/cron/gateway-health every few minutes, so a gateway is checked even when nobody is paying" },
      { gateway: "both", name: "APP_URL", required: false, set: envSet("APP_URL"), hint: "The public https address, used for card return pages and the webhook addresses shown below" },
    ],
  };
};

/** Checks every configured gateway now. */
export const checkGatewaysNow = async (session: Session | null): Promise<boolean> => {
  if (!session || session.role !== "admin") return false;
  await Promise.all((["azampay", "pawapay"] as GatewayId[]).map(probeGateway));
  return true;
};

/** Checks the gateways nobody has looked at for two minutes. Opening the monitor page uses this, so it never shows old news. */
export const refreshStaleGateways = async (session: Session | null): Promise<void> => {
  if (!session || session.role !== "admin") return;
  const health = await loadHealth();
  await Promise.all(
    (["azampay", "pawapay"] as GatewayId[])
      .filter((g) => configured(g) && (!health[g] || Date.now() - Date.parse(health[g]!.checked_at) > 2 * 60_000))
      .map(probeGateway),
  );
};

/** An admin changes which gateway mobile money goes through. It decides where money flows, so it asks for the password and is logged. */
export const setGatewayMode = async (session: Session | null, mode: unknown, password: unknown): Promise<MoneyResult> => {
  if (!session || session.role !== "admin" || !gatewayModes.includes(mode as GatewayMode)) return "invalid";
  const check = await confirmPassword(session, password);
  if (check !== "ok") return check === "locked" ? "locked" : "wrong-password";
  if (mode === "pawapay" && !configured("pawapay")) return "unavailable";
  if (mode === "azampay" && !configured("azampay")) return "unavailable";

  await asBackend(`mutation($m: String!, $u: uuid!) { update_gateway_settings(where: {}, _set: { mode: $m, updated_by: $u, updated_at: "now()" }) { affected_rows } }`, { m: mode, u: session.userId });
  await asBackend(
    `mutation($o: audit_log_insert_input!) { insert_audit_log_one(object: $o) { id } }`,
    { o: { actor_user_id: session.userId, actor_name: session.name, action: "Changed mobile money routing", target: String(mode), area: "Finance" } },
  );
  return "done";
};
