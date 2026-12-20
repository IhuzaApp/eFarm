"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Activity, AlertTriangle, CheckCircle2, CircleSlash, Copy, RefreshCw, ShieldCheck, X } from "lucide-react";
import { checkGatewaysAction, setGatewayModeAction } from "@/app/actions/gateways";
import ConfirmWithPassword, { type ConfirmRequest } from "@/components/admin/ConfirmWithPassword";
import { AdminPageHeader, Badge, Panel, type Tone } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin";
import type { MoneyResult } from "@/lib/finance";
import { formatMoney, cn } from "@/lib/utils";
import type { GatewayCard, GatewayMode, GatewayMonitor, GatewayStatusLabel } from "@/server/dal/gateways";

const statusTone: Record<GatewayStatusLabel, Tone> = { operational: "success", degraded: "warning", down: "danger", not_configured: "neutral", unknown: "neutral" };
const statusText: Record<GatewayStatusLabel, string> = { operational: "Operational", degraded: "Degraded", down: "Down", not_configured: "Not set up", unknown: "Not checked yet" };

const modes: { id: GatewayMode; title: string; text: string }[] = [
  { id: "auto", title: "Automatic (recommended)", text: "AzamPay takes MTN. If it fails three times in a row, PawaPay takes over until AzamPay answers again. Cards stay on AzamPay." },
  { id: "azampay", title: "Always AzamPay", text: "MTN always goes through AzamPay, even if it is down. Use this to switch the backup off." },
  { id: "pawapay", title: "Always PawaPay", text: "MTN goes through PawaPay now, for example while AzamPay is being repaired. Cards stay on AzamPay." },
];

const reasonText = { forced: "chosen by an admin", primary: "the normal gateway", failover: "backup, because AzamPay is down", only: "the only one set up" } as const;

const resultText: Partial<Record<MoneyResult, string>> = {
  done: "Routing changed.",
  unavailable: "That gateway is not set up yet. Add its keys to the environment first.",
  invalid: "That choice is not valid.",
};

const ago = (iso?: string): string => {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return formatDateTime(iso);
};

const providerNames: Record<string, string> = { MTN_MOMO_RWA: "MTN", AIRTEL_RWA: "Airtel" };
const opTone = { OPERATIONAL: "success", DELAYED: "warning", CLOSED: "danger" } as const;
const opText = { OPERATIONAL: "Open", DELAYED: "Delayed", CLOSED: "Closed" } as const;

function History({ recent }: { recent: GatewayCard["recent"] }) {
  if (recent.length === 0) return <p className="text-xs text-slate-500">No checks recorded yet.</p>;
  return (
    <div>
      <div className="flex flex-wrap gap-1" role="img" aria-label={`Last ${recent.length} checks: ${recent.filter((r) => r.ok).length} worked, ${recent.filter((r) => !r.ok).length} failed`}>
        {[...recent].reverse().map((r, i) => (
          <span key={i} title={`${r.ok ? "Worked" : "Failed"} · ${formatDateTime(r.at)}${r.latencyMs ? ` · ${r.latencyMs} ms` : ""} · ${r.source === "payment" ? "a real payment" : "a check"}`} className={cn("h-5 w-2 rounded-sm", r.ok ? "bg-emerald-500" : "bg-rose-500")} />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">Oldest on the left. Green worked, red failed.</p>
    </div>
  );
}

function GatewayPanel({ g, active }: { g: GatewayCard; active: boolean }) {
  const Icon = g.status === "operational" ? CheckCircle2 : g.status === "not_configured" || g.status === "unknown" ? CircleSlash : AlertTriangle;
  return (
    <Panel
      title={g.name}
      description={g.role === "primary" ? "Primary gateway" : "Backup gateway"}
      action={
        <div className="flex items-center gap-2">
          {active && <Badge tone="indigo">Taking mobile money</Badge>}
          <Badge tone={statusTone[g.status]}><Icon className="mr-1 inline h-3 w-3" aria-hidden />{statusText[g.status]}</Badge>
        </div>
      }
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
        <div><dt className="text-xs text-slate-500">Last checked</dt><dd className="font-medium">{ago(g.checkedAt)}</dd></div>
        <div><dt className="text-xs text-slate-500">Answer time</dt><dd className="font-medium">{g.latencyMs ? `${g.latencyMs} ms` : "n/a"}</dd></div>
        <div><dt className="text-xs text-slate-500">Failures in a row</dt><dd className={cn("font-medium", g.failures > 0 && "text-rose-600")}>{g.failures}</dd></div>
        <div><dt className="text-xs text-slate-500">Last worked</dt><dd className="font-medium">{ago(g.lastOkAt)}</dd></div>
      </dl>

      {g.note && g.failures > 0 && (
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700"><strong>Last problem ({ago(g.lastFailureAt)}):</strong> {g.note}</p>
      )}

      <div className="mt-4"><History recent={g.recent} /></div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">What it does for eFarm</p>
          <ul className="mt-1.5 space-y-1 text-sm text-slate-700">{g.does.map((d) => <li key={d} className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden />{d}</li>)}</ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last 24 hours</p>
          <p className="mt-1.5 text-sm text-slate-700">
            <strong>{g.last24h.total}</strong> payments · <span className="text-emerald-700">{g.last24h.succeeded} paid</span> · <span className={g.last24h.failed > 0 ? "text-rose-600" : ""}>{g.last24h.failed} not paid</span>
          </p>
          {g.balance && (
            <p className="mt-1 text-sm text-slate-700">Balance <strong>{formatMoney(g.balance.available)}</strong>, can pay out <strong>{formatMoney(g.balance.payable)}</strong></p>
          )}
        </div>
      </div>

      {g.providers && Object.keys(g.providers).length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Mobile money in Rwanda, as PawaPay sees it</p>
          <div className="mt-1.5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="pb-1 font-medium">Provider</th><th className="pb-1 font-medium">Collections</th><th className="pb-1 font-medium">Payouts</th><th className="pb-1 font-medium">Refunds</th></tr></thead>
              <tbody>
                {Object.entries(g.providers).filter(([name]) => providerNames[name]).map(([name, ops]) => (
                  <tr key={name} className="border-t border-slate-100">
                    <td className="py-1.5 font-medium">{providerNames[name]}</td>
                    {(["DEPOSIT", "PAYOUT", "REFUND"] as const).map((op) => (
                      <td key={op} className="py-1.5">{ops[op] ? <Badge tone={opTone[ops[op]!]}>{opText[ops[op]!]}</Badge> : <span className="text-slate-400">n/a</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  );
}

export default function GatewaysView({ monitor, origin }: { monitor: GatewayMonitor; origin: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<GatewayMode>(monitor.mode);
  const [confirm, setConfirm] = useState<ConfirmRequest | undefined>();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | undefined>();
  const [checking, startChecking] = useTransition();
  const [copied, setCopied] = useState<string | undefined>();

  // The page keeps itself fresh, so an outage shows up without anyone pressing a button.
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(timer);
  }, [router]);

  const [azam, pawa] = monitor.gateways;
  const failedOver = monitor.active === "pawapay" && monitor.activeReason === "failover";
  const addresses = useMemo(
    () => [
      { label: "AzamPay webhook", url: `${origin}/api/webhooks/azampay`, where: "AzamPay Developers page, Callback URL" },
      { label: "PawaPay deposits callback", url: `${origin}/api/pawapay/deposits`, where: "PawaPay Dashboard, System configuration, Callbacks, Deposits" },
      { label: "PawaPay payouts callback", url: `${origin}/api/pawapay/payouts`, where: "PawaPay Dashboard, System configuration, Callbacks, Payouts" },
      { label: "PawaPay refunds callback", url: `${origin}/api/pawapay/refunds`, where: "PawaPay Dashboard, System configuration, Callbacks, Refunds" },
      { label: "PawaPay checkouts callback", url: `${origin}/api/pawapay/checkouts`, where: "PawaPay Dashboard, System configuration, Callbacks, Checkouts" },
      { label: "Health check for a scheduler", url: `${origin}/api/cron/gateway-health`, where: "Call it every 2 to 5 minutes with the header Authorization: Bearer <CRON_SECRET>" },
    ],
    [origin],
  );

  const checkNow = () =>
    startChecking(async () => {
      const ok = await checkGatewaysAction();
      setNotice({ ok, text: ok ? "Both gateways were checked." : "That could not be done." });
      router.refresh();
    });

  const askMode = () =>
    setConfirm({
      title: "Change how mobile money is routed?",
      description: "This decides where new MTN payments go. Payments already started stay with the gateway that took them.",
      lines: [["Now", modes.find((m) => m.id === monitor.mode)!.title], ["New choice", modes.find((m) => m.id === mode)!.title]],
      confirmLabel: "Change routing",
      tone: "approve",
      run: (password) => setGatewayModeAction(mode, password),
    });

  const finished = (result: MoneyResult) => {
    setConfirm(undefined);
    setNotice({ ok: result === "done", text: resultText[result] ?? "That could not be done." });
    router.refresh();
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      setTimeout(() => setCopied(undefined), 1800);
    } catch {
      setCopied(undefined);
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Payment gateways"
        description="Whether AzamPay and PawaPay are working, which one takes mobile money now, and what to set up. A payment always stays with the gateway that took it."
        actions={
          <button type="button" onClick={checkNow} disabled={checking} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <RefreshCw className={cn("h-4 w-4", checking && "animate-spin")} aria-hidden /> {checking ? "Checking…" : "Check now"}
          </button>
        }
      />

      {notice && (
        <p role={notice.ok ? "status" : "alert"} className={cn("mb-4 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm", notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700")}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(undefined)} aria-label="Dismiss" className="rounded p-1 hover:bg-white/60"><X className="h-4 w-4" aria-hidden /></button>
        </p>
      )}

      <div role="status" className={cn("mb-6 flex items-start gap-3 rounded-2xl p-4", failedOver ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "bg-indigo-50 text-indigo-900")}>
        {failedOver ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : <Activity className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
        <div className="text-sm">
          <p className="font-semibold">
            {failedOver ? "AzamPay is down. PawaPay is taking MTN payments." : `Mobile money is going through ${monitor.active === "azampay" ? "AzamPay" : "PawaPay"}.`}
          </p>
          <p className="mt-0.5 opacity-90">
            {monitor.active === "azampay" ? "AzamPay" : "PawaPay"} is {reasonText[monitor.activeReason]}. Cards always use AzamPay. Airtel Money always uses PawaPay.
            {failedOver && " It goes back to AzamPay by itself as soon as AzamPay answers again."}
          </p>
        </div>
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <GatewayPanel g={azam} active={monitor.active === "azampay"} />
        <GatewayPanel g={pawa} active={monitor.active === "pawapay"} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Routing" description="Who takes MTN Mobile Money payments, collections and refunds.">
          <fieldset className="space-y-2">
            <legend className="sr-only">Routing</legend>
            {modes.map((m) => (
              <label key={m.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3", mode === m.id ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-indigo-300")}>
                <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="mt-1 accent-indigo-600" />
                <span><span className="block text-sm font-semibold">{m.title}</span><span className="block text-xs text-slate-500">{m.text}</span></span>
              </label>
            ))}
          </fieldset>
          <button type="button" onClick={askMode} disabled={mode === monitor.mode} className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Save routing</button>
        </Panel>

        <Panel title="What to set up" description="Add these to the environment, then restart the app. Values are never shown here.">
          <ul className="space-y-2">
            {monitor.env.map((e) => (
              <li key={e.name} className="flex items-start gap-3 text-sm">
                {e.set ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden /> : <CircleSlash className={cn("mt-0.5 h-4 w-4 shrink-0", e.required ? "text-rose-500" : "text-slate-400")} aria-hidden />}
                <span className="min-w-0">
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold">{e.name}</code>
                  <span className="ml-2 text-xs text-slate-500">{e.set ? "set" : e.required ? "missing" : "optional, not set"}</span>
                  <span className="block text-xs text-slate-500">{e.hint}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Addresses to give the gateways</p>
          <ul className="mt-1.5 space-y-2">
            {addresses.map((a) => (
              <li key={a.url} className="rounded-lg border border-slate-200 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{a.label}</span>
                  <button type="button" onClick={() => copy(a.url)} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-indigo-700 hover:bg-indigo-50"><Copy className="h-3 w-3" aria-hidden /> {copied === a.url ? "Copied" : "Copy"}</button>
                </div>
                <p className="mt-0.5 break-all font-mono text-slate-600">{a.url}</p>
                <p className="mt-0.5 text-slate-500">{a.where}</p>
              </li>
            ))}
          </ul>
          {origin.startsWith("http://") && <p className="mt-2 text-xs text-amber-700">These are local addresses. Gateways can only call a public https address.</p>}
        </Panel>
      </div>

      <ConfirmWithPassword request={confirm} onClose={() => setConfirm(undefined)} onFinished={finished} />
    </>
  );
}
