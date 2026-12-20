"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Banknote, Check, Download, Eye, Landmark, Lock, RefreshCw, Undo2, Wallet, X } from "lucide-react";
import { revealAdminCodeAction } from "@/app/actions/escrow";
import type { PayoutDecision } from "@/server/dal/finance";
import { checkPayoutAction, decidePayoutAction, payOutWalletAction, resolveOrderPaymentAction, resolveVetPaymentAction, retryRefundAction } from "@/app/actions/finance";
import { AreaChart, BarList, chartColors } from "@/components/admin/charts";
import ConfirmWithPassword, { type ConfirmRequest } from "@/components/admin/ConfirmWithPassword";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, KpiCard, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin";
import { MAX_CODE_ATTEMPTS } from "@/lib/escrow";
import { feeKindLabel, inRange, periodOptions, periodRange, type FeeKind, type FinanceData, type LedgerEntry, type MoneyResult, type PayoutRow, type PeriodId, type WalletRow } from "@/lib/finance";
import { cn, formatMoney, formatMoneyShort } from "@/lib/utils";
import type { HeldPayment, PaymentState } from "@/types/orders";

type Tab = "overview" | "held" | "wallets" | "payouts" | "transactions";

const bankLines = (b: NonNullable<PayoutRow["bank"]>): [string, string][] => [
  ["Bank", `${b.bankName}, ${b.bankCountry}`],
  ["Account name", b.accountName],
  ["Account number", b.accountNumber],
  ["SWIFT / BIC", b.swiftCode],
  ...(b.branch ? [["Branch", b.branch] as [string, string]] : []),
];


const escrowTone: Record<PaymentState, Tone> = { held: "info", released: "success", refunded: "neutral" };
const escrowLabel: Record<PaymentState, string> = { held: "Held", released: "Released", refunded: "Refunded" };
const payoutTone: Record<PayoutRow["status"], Tone> = { pending: "warning", approved: "info", processing: "indigo", paid: "success", rejected: "neutral" };
const payoutLabel: Record<PayoutRow["status"], string> = { pending: "Waiting", approved: "Approved", processing: "Sending", paid: "Paid", rejected: "Rejected" };

const resultText: Record<MoneyResult, string> = {
  done: "Done.",
  sending: "Queued with the payment gateway. It shows as paid as soon as the mobile money operator confirms it. Use Check status to look again. If the gateway never received it, the same payout is sent again.",
  "not-actionable": "That could not be changed. It may already have been handled, so the page was refreshed.",
  "wrong-password": "That password is not right.",
  locked: "Your account is locked for 15 minutes after too many wrong passwords.",
  insufficient: "The wallet, or our payment balance with AzamPay, does not cover that. Nothing was sent.",
  invalid: "That request was not valid.",
  "no-account": "There is no MTN or Airtel Rwanda number for this person. Ask them to request the payout with one.",
  failed: "The gateway could not complete that. The money was not moved, and the reason is shown on the row.",
  unavailable: "The payment gateway is not available right now. Nothing was sent.",
  "too-large": "That is more than eFarm sends through a gateway in one payout (see Settings). Send it by hand from your own account, then choose Sent by hand.",
  "wrong-gateway": "Airtel numbers can only be paid through PawaPay. Choose PawaPay, or send it by hand.",
};

const sum = (rows: LedgerEntry[], pick: (e: LedgerEntry) => boolean): number => rows.filter(pick).reduce((n, e) => n + e.amount, 0);

const csvCell = (value: string | number): string => `"${String(value).replaceAll('"', '""')}"`;

/** One CSV file of whatever the ledger is showing, so it can go to an accountant. */
const downloadCsv = (rows: LedgerEntry[]) => {
  const head = ["Date", "Type", "Party", "Kind", "Reference", "Description", "Amount", "Status", "Channel"];
  const lines = rows.map((e) => [e.at, e.label, e.party, e.partyKind, e.reference ?? "", e.description, e.amount.toFixed(2), e.status, e.channel].map(csvCell).join(","));
  const url = URL.createObjectURL(new Blob([[head.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "efarm-transactions.csv";
  a.click();
  URL.revokeObjectURL(url);
};

interface Props {
  data: FinanceData;
  escrows: HeldPayment[];
  /** The time on the server when the page was built, so the period filter agrees with the data. */
  nowIso: string;
}

export default function FinanceView({ data, escrows, nowIso }: Props) {
  const router = useRouter();
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<PeriodId>("30d");
  const [month, setMonth] = useState(nowIso.slice(0, 7));
  const range = useMemo(() => periodRange(period, now, month), [period, now, month]);

  const [confirm, setConfirm] = useState<ConfirmRequest | undefined>();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | undefined>();
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [revealing, startReveal] = useTransition();

  /* Filters that belong to one tab */
  const [heldOnly, setHeldOnly] = useState(true);
  const [walletKind, setWalletKind] = useState<"all" | "seller" | "vet">("all");
  const [owedOnly, setOwedOnly] = useState(false);
  const [walletSearch, setWalletSearch] = useState("");
  const [payoutStatus, setPayoutStatus] = useState<"all" | PayoutRow["status"]>("all");
  const [ledgerGroup, setLedgerGroup] = useState<"all" | LedgerEntry["group"]>("all");
  const [ledgerChannel, setLedgerChannel] = useState<"all" | LedgerEntry["channel"]>("all");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [shown, setShown] = useState(100);

  /* ---------- Numbers ---------- */
  const heldEscrows = escrows.filter((e) => e.state === "held");
  const heldTotal = heldEscrows.reduce((n, e) => n + e.amount, 0) + data.heldBookings.reduce((n, b) => n + b.amount, 0);
  const owedTotal = data.wallets.reduce((n, w) => n + Math.max(w.available, 0), 0);
  const waitingPayouts = data.payouts.filter((p) => p.status === "pending" || p.status === "approved");
  const lockedCount = heldEscrows.filter((e) => e.locked).length + data.heldBookings.filter((b) => b.failedAttempts >= MAX_CODE_ATTEMPTS).length;

  const periodLedger = data.ledger.filter((e) => inRange(e.at, range));
  const moneyIn = sum(periodLedger, (e) => e.group === "in" && e.status === "completed");
  const feesTaken = -sum(periodLedger, (e) => e.group === "fee" && e.status === "completed");
  const paidOut = -sum(periodLedger, (e) => e.group === "payout" && e.status === "completed");

  const periodFees = data.fees.filter((f) => inRange(f.at, range));
  const feeTotal = (kind: FeeKind) => periodFees.filter((f) => f.kind === kind).reduce((n, f) => n + f.amount, 0);
  const sellerVetFees = feeTotal("seller_fee") + feeTotal("vet_fee");
  const earned = sellerVetFees + feeTotal("buyer_fee") + feeTotal("cancel_fee");
  const gatewayCost = feeTotal("gateway_cost");

  const monthly = useMemo(() => {
    const keys = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1)).toISOString().slice(0, 7));
    return keys.map((k) => ({
      label: new Date(`${k}-01T12:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
      value: Math.round(data.ledger.filter((e) => e.group === "in" && e.status === "completed" && e.at.slice(0, 7) === k).reduce((n, e) => n + e.amount, 0)),
    }));
  }, [data.ledger, now]);

  const paidInPeriod = (key: string) => -sum(periodLedger, (e) => e.walletKey === key && e.group === "payout" && e.status === "completed");

  /* ---------- Money actions: each opens the password popup ---------- */
  const finished = (result: MoneyResult) => {
    setConfirm(undefined);
    setNotice({ ok: result === "done" || result === "sending", text: resultText[result] });
    router.refresh();
  };

  const checkPayout = (id: string) =>
    startReveal(async () => {
      finished(await checkPayoutAction(id));
    });

  const askRefund = (r: FinanceData["refunds"][number]) =>
    setConfirm({
      title: "Try this refund again?",
      description: "The money goes back to the person who paid, through the same method they used.",
      lines: [["For", r.reference], ["Method", r.method === "mtn" ? "MTN Mobile Money" : r.method === "card" ? "Card" : "Airtel Money"], ["Amount", formatMoney(r.amount)], ...(r.note ? [["Last problem", r.note] as [string, string]] : [])],
      confirmLabel: "Refund now",
      tone: "approve",
      run: (password) => retryRefundAction(r.id, password),
    });

  const askOrder = (e: HeldPayment, decision: "release" | "refund") =>
    setConfirm({
      title: decision === "release" ? "Release this payment?" : "Refund the buyer?",
      description: decision === "release" ? "The seller is paid now, without the buyer's code." : "The money goes back to the buyer and the animals go back on sale.",
      lines: [["Order", e.orderId], ["Item", e.item], ["Buyer", e.buyer], ["Seller", e.seller], ["Amount", formatMoney(e.amount)]],
      confirmLabel: decision === "release" ? "Release payment" : "Refund buyer",
      tone: decision === "release" ? "approve" : "danger",
      run: (password) => resolveOrderPaymentAction(e.orderId, decision, password),
    });

  const askVet = (b: FinanceData["heldBookings"][number], decision: "release" | "refund") =>
    setConfirm({
      title: decision === "release" ? "Release this vet payment?" : "Refund the customer?",
      description: decision === "release" ? "The vet is paid now, without the customer's code." : "The booking is cancelled and the fee goes back to the customer.",
      lines: [["Booking", b.number], ["Service", b.service], ["Vet", b.vet], ["Customer", b.customer], ["Amount", formatMoney(b.amount)]],
      confirmLabel: decision === "release" ? "Release payment" : "Refund customer",
      tone: decision === "release" ? "approve" : "danger",
      run: (password) => resolveVetPaymentAction(b.number, decision, password),
    });

  const askPayout = (p: PayoutRow, decision: PayoutDecision) => {
    const gatewayName = decision === "send_azampay" ? "AzamPay" : "PawaPay";
    const bank = p.method === "bank";
    const destination: [string, string][] = bank && p.bank ? bankLines(p.bank) : p.account ? [["Mobile money", p.account]] : [];
    const titles: Record<PayoutDecision, string> = {
      approve: "Approve this payout?",
      reject: "Reject this payout?",
      send_azampay: "Send this payout with AzamPay?",
      send_pawapay: "Send this payout with PawaPay?",
      manual: bank ? "Record this bank transfer?" : "Record this transfer by hand?",
    };
    const descriptions: Partial<Record<PayoutDecision, string>> = {
      send_azampay: "The money is sent to their mobile money number now through AzamPay. AzamPay's payout fee is taken from the amount. It leaves the wallet when the payment is confirmed.",
      send_pawapay: "The money is sent to their mobile money number now through PawaPay. PawaPay's payout fee for that network is taken from the amount. It leaves the wallet when the payment is confirmed.",
      manual: "Send the money yourself from your own account, outside eFarm, to the details shown, then confirm here. Confirming takes the full amount out of their wallet and tells them it was sent. No fee is taken.",
    };
    const confirmLabels: Record<PayoutDecision, string> = {
      approve: "Approve payout",
      reject: "Reject payout",
      send_azampay: `Send with ${gatewayName}`,
      send_pawapay: `Send with ${gatewayName}`,
      manual: "Transfer done",
    };
    setConfirm({
      title: titles[decision],
      description: descriptions[decision],
      lines: [["Payout", p.code], ["For", `${p.ownerName} (${p.ownerKind})`], ["Amount", formatMoney(p.amount)], ...(decision === "approve" || decision === "reject" ? [] : destination)],
      confirmLabel: confirmLabels[decision],
      tone: decision === "reject" ? "danger" : "approve",
      run: (password) => decidePayoutAction(p.id, decision, password),
    });
  };
  const askWalletPayout = (w: WalletRow) =>
    setConfirm({
      title: `Pay out ${w.name}`,
      description: "Sends the money to the mobile money number on their account, through the gateway that is taking payments. It leaves the wallet when the payment is confirmed.",
      lines: [["Wallet", `${w.name} (${w.kind})`], ["Holds now", formatMoney(w.available)]],
      amount: { label: "Amount to pay out (RWF)", max: Math.floor(Math.max(w.available, 0)), initial: Math.floor(Math.max(w.available, 0)) },
      confirmLabel: "Send payout",
      tone: "approve",
      run: (password, amount) => payOutWalletAction(w.kind, w.ownerId, amount ?? 0, password),
    });

  const showCode = (orderId: string) =>
    startReveal(async () => {
      const result = await revealAdminCodeAction(orderId);
      if (result.ok) setCodes((c) => ({ ...c, [orderId]: result.code }));
      else setNotice({ ok: false, text: `The code for ${orderId} is not available.` });
    });

  /* ---------- Tab content ---------- */
  const wallets = data.wallets.filter((w) => {
    if (walletKind !== "all" && w.kind !== walletKind) return false;
    if (owedOnly && w.available <= 0) return false;
    const q = walletSearch.trim().toLowerCase();
    return !q || `${w.name} ${w.email ?? ""}`.toLowerCase().includes(q);
  });

  const payouts = data.payouts.filter((p) => (payoutStatus === "all" || p.status === payoutStatus) && inRange(p.requestedAt, range));

  const ledger = periodLedger.filter((e) => {
    if (ledgerGroup !== "all" && e.group !== ledgerGroup) return false;
    if (ledgerChannel !== "all" && e.channel !== ledgerChannel) return false;
    const q = ledgerSearch.trim().toLowerCase();
    return !q || `${e.party} ${e.reference ?? ""} ${e.description} ${e.label}`.toLowerCase().includes(q);
  });

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "held", label: "Held payments", count: heldEscrows.length + data.heldBookings.length },
    { id: "wallets", label: "Wallets", count: data.wallets.length },
    { id: "payouts", label: "Payouts", count: waitingPayouts.length },
    { id: "transactions", label: "Transactions" },
  ];

  return (
    <>
      <AdminPageHeader title="Finance" description="Money held for orders and visits, what every wallet holds, payouts, and every transaction. Anything that moves money asks for your password." />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs<Tab> label="Finance sections" value={tab} onChange={(t) => { setTab(t); setShown(100); }} options={tabs} />
        {tab !== "held" && tab !== "wallets" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="period" className="text-slate-500">Period</label>
            <select id="period" value={period} onChange={(e) => { setPeriod(e.target.value as PeriodId); setShown(100); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {periodOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            {period === "month" && <input type="month" aria-label="Month" value={month} max={nowIso.slice(0, 7)} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />}
          </div>
        )}
      </div>

      {notice && (
        <p role={notice.ok ? "status" : "alert"} className={cn("mb-4 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm", notice.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700")}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(undefined)} aria-label="Dismiss" className="rounded p-1 hover:bg-white/60"><X className="h-4 w-4" aria-hidden /></button>
        </p>
      )}

      {/* ---------- Overview ---------- */}
      {tab === "overview" && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard label="We owe wallets" value={formatMoney(owedTotal)} hint="Ready to pay out now" icon={Wallet} tone="warning" />
            <KpiCard label="Held in escrow" value={formatMoney(heldTotal)} hint={`${heldEscrows.length + data.heldBookings.length} payments waiting for a code`} icon={Lock} tone="info" />
            <KpiCard label="Money in" value={formatMoney(moneyIn)} hint="Sales in this period" icon={Banknote} tone="success" />
            <KpiCard label="Platform fees" value={formatMoney(feesTaken)} hint="Taken in this period" icon={Landmark} tone="indigo" />
            <KpiCard label="Paid out" value={formatMoney(paidOut)} hint="To sellers and vets in this period" icon={Check} tone="neutral" />
          </div>

          <div className="mb-6 grid gap-6 xl:grid-cols-3">
            <Panel title="Sales by month" description="Money in, last 6 months" className="xl:col-span-2">
              <AreaChart data={monthly} format={(n) => formatMoneyShort(n)} ariaLabel={`Sales by month: ${monthly.map((m) => `${m.label} ${m.value}`).join(", ")}`} />
            </Panel>
            <Panel title="Biggest balances" description="What we owe, per wallet">
              {data.wallets.filter((w) => w.available > 0).length === 0 ? (
                <p className="text-sm text-slate-500">No wallet holds money right now.</p>
              ) : (
                <BarList ariaLabel="Biggest wallet balances" rows={data.wallets.filter((w) => w.available > 0).slice(0, 6).map((w) => ({ label: w.name, value: Math.round(w.available), color: chartColors.emerald }))} />
              )}
            </Panel>
          </div>

          <Panel title="What eFarm earned" description="Fees charged in this period. The gateway's collection cost comes out of the seller and vet fee." className="mb-6">
            <dl className="max-w-xl space-y-1 text-sm">
              <div className="flex justify-between border-b border-slate-100 py-1.5"><dt className="text-slate-600">{feeKindLabel.seller_fee}</dt><dd className="font-semibold tabular-nums">{formatMoney(feeTotal("seller_fee"))}</dd></div>
              <div className="flex justify-between border-b border-slate-100 py-1.5"><dt className="text-slate-600">{feeKindLabel.vet_fee}</dt><dd className="font-semibold tabular-nums">{formatMoney(feeTotal("vet_fee"))}</dd></div>
              <div className="flex justify-between border-b border-slate-100 py-1.5"><dt className="text-slate-600">{feeKindLabel.gateway_cost}</dt><dd className="font-semibold tabular-nums text-rose-700">- {formatMoney(gatewayCost)}</dd></div>
              <div className="flex justify-between border-b border-slate-100 py-1.5"><dt className="font-medium">Left from the seller and vet fee</dt><dd className="font-semibold tabular-nums">{formatMoney(sellerVetFees - gatewayCost)}</dd></div>
              <div className="flex justify-between border-b border-slate-100 py-1.5"><dt className="text-slate-600">{feeKindLabel.buyer_fee}</dt><dd className="font-semibold tabular-nums">+ {formatMoney(feeTotal("buyer_fee"))}</dd></div>
              <div className="flex justify-between border-b border-slate-100 py-1.5"><dt className="text-slate-600">{feeKindLabel.cancel_fee}</dt><dd className="font-semibold tabular-nums">+ {formatMoney(feeTotal("cancel_fee"))}</dd></div>
              <div className="flex justify-between py-1.5"><dt className="font-semibold">eFarm earned</dt><dd className="text-base font-bold tabular-nums">{formatMoney(earned - gatewayCost)}</dd></div>
            </dl>
            <p className="mt-2 text-xs text-slate-500">Payout fees ({formatMoney(feeTotal("payout_fee"))} in this period) are what the gateways charge to send money out. They are passed on to the seller or vet, so they are not counted as earnings. Collection costs use the rates in <code>src/lib/fees.ts</code>: PawaPay&apos;s are from its price list, AzamPay&apos;s are estimates until you enter your contract rates.</p>
          </Panel>

          <Panel title="Needs your attention">
            <ul className="grid gap-3 sm:grid-cols-3">
              <li className="rounded-xl border border-slate-200 p-4">
                <p className="text-2xl font-bold">{lockedCount}</p>
                <p className="text-sm text-slate-600">Payments locked after wrong codes</p>
                <button type="button" onClick={() => setTab("held")} className="mt-2 text-xs font-semibold text-indigo-700 hover:underline">Open held payments</button>
              </li>
              <li className="rounded-xl border border-slate-200 p-4">
                <p className="text-2xl font-bold">{waitingPayouts.length}</p>
                <p className="text-sm text-slate-600">Payouts waiting for you</p>
                <button type="button" onClick={() => setTab("payouts")} className="mt-2 text-xs font-semibold text-indigo-700 hover:underline">Open payouts</button>
              </li>
              <li className="rounded-xl border border-slate-200 p-4">
                <p className="text-2xl font-bold">{data.wallets.filter((w) => w.available > 0).length}</p>
                <p className="text-sm text-slate-600">Wallets with money to pay out</p>
                <button type="button" onClick={() => { setOwedOnly(true); setTab("wallets"); }} className="mt-2 text-xs font-semibold text-indigo-700 hover:underline">Open wallets</button>
              </li>
            </ul>
          </Panel>
        </>
      )}

      {/* ---------- Held payments ---------- */}
      {tab === "held" && (
        <div className="space-y-6">
          <Panel
            flush
            title="Payments held for orders"
            description="The buyer gets a confirmation code. When the seller enters it, the payment goes to their wallet. You can also release or refund one yourself."
            action={<label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={heldOnly} onChange={(e) => setHeldOnly(e.target.checked)} className="h-4 w-4 accent-indigo-600" /> Held only</label>}
          >
            <div className={tableClass.wrap}>
              <table className={tableClass.table}>
                <thead>
                  <tr>
                    <th className={tableClass.th}>Order</th>
                    <th className={tableClass.th}>Buyer and seller</th>
                    <th className={`${tableClass.th} text-right`}>Amount</th>
                    <th className={tableClass.th}>Confirmation code</th>
                    <th className={tableClass.th}>Status</th>
                    <th className={tableClass.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {escrows.filter((e) => !heldOnly || e.state === "held").length === 0 && <EmptyRow colSpan={6}>{heldOnly ? "No order payments are held right now." : "No order payments yet."}</EmptyRow>}
                  {escrows.filter((e) => !heldOnly || e.state === "held").map((e) => (
                    <tr key={e.orderId} className={tableClass.row}>
                      <td className={tableClass.td}><p className="font-semibold text-slate-900">{e.orderId}</p><p className="max-w-56 text-xs text-slate-500">{e.item}</p></td>
                      <td className={tableClass.td}><p>{e.buyer}</p><p className="text-xs text-slate-500">to {e.seller}</p></td>
                      <td className={`${tableClass.td} text-right font-semibold`}>{formatMoney(e.amount)}</td>
                      <td className={tableClass.td}>
                        {e.state === "held" ? (
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold tracking-widest">{codes[e.orderId] ?? "••• •••"}</span>
                            {!codes[e.orderId] && <RowAction icon={Eye} label={revealing ? "…" : "Show"} onClick={() => showCode(e.orderId)} />}
                            {e.failedAttempts > 0 && <span className="text-xs text-amber-700">{e.failedAttempts} of {MAX_CODE_ATTEMPTS} wrong</span>}
                          </div>
                        ) : <span className="text-xs text-slate-400">Used</span>}
                      </td>
                      <td className={tableClass.td}>
                        <Badge tone={e.locked ? "danger" : escrowTone[e.state]}>{e.locked ? "Locked" : escrowLabel[e.state]}</Badge>
                        {e.state === "released" && <p className="mt-1 text-xs text-slate-500">{e.releasedBy === "admin" ? "By an admin" : "With the buyer's code"}</p>}
                        {e.note && e.state === "held" && <p className="mt-1 max-w-48 text-xs text-amber-700">{e.note}</p>}
                        <p className="mt-1 text-xs text-slate-400">Held since {formatDateTime(e.heldSince)}</p>
                      </td>
                      <td className={tableClass.td}>
                        {e.state === "held" && (
                          <div className="flex justify-end gap-2">
                            <RowAction tone="approve" icon={Check} label="Release" onClick={() => askOrder(e, "release")} />
                            <RowAction tone="danger" icon={Undo2} label="Refund" onClick={() => askOrder(e, "refund")} />
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel flush title="Payments held for vet visits" description="The customer gets a code. The vet enters it after the visit. Use this when a booking is stuck, for example after wrong codes.">
            <div className={tableClass.wrap}>
              <table className={tableClass.table}>
                <thead>
                  <tr>
                    <th className={tableClass.th}>Booking</th>
                    <th className={tableClass.th}>Vet and customer</th>
                    <th className={`${tableClass.th} text-right`}>Amount</th>
                    <th className={tableClass.th}>Status</th>
                    <th className={tableClass.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.heldBookings.length === 0 && <EmptyRow colSpan={5}>No vet visit payments are held right now.</EmptyRow>}
                  {data.heldBookings.map((b) => {
                    const locked = b.failedAttempts >= MAX_CODE_ATTEMPTS;
                    return (
                      <tr key={b.number} className={tableClass.row}>
                        <td className={tableClass.td}><p className="font-semibold text-slate-900">{b.number}</p><p className="text-xs text-slate-500">{b.service}</p></td>
                        <td className={tableClass.td}><p>{b.vet}</p><p className="text-xs text-slate-500">for {b.customer}</p></td>
                        <td className={`${tableClass.td} text-right font-semibold`}>{formatMoney(b.amount)}</td>
                        <td className={tableClass.td}>
                          <Badge tone={locked ? "danger" : b.status === "confirmed" ? "success" : "warning"}>{locked ? "Locked" : b.status === "confirmed" ? "Vet confirmed" : "Waiting for the vet"}</Badge>
                          <p className="mt-1 text-xs text-slate-400">Held since {formatDateTime(b.heldSince)}</p>
                        </td>
                        <td className={tableClass.td}>
                          <div className="flex justify-end gap-2">
                            {b.status === "confirmed" && <RowAction tone="approve" icon={Check} label="Release" onClick={() => askVet(b, "release")} />}
                            <RowAction tone="danger" icon={Undo2} label="Refund" onClick={() => askVet(b, "refund")} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {data.refunds.length > 0 && (
            <Panel flush title="Refunds on their way back" description="Money being returned to the person who paid. A refund that failed can be tried again.">
              <div className={tableClass.wrap}>
                <table className={tableClass.table}>
                  <thead>
                    <tr>
                      <th className={tableClass.th}>For</th>
                      <th className={tableClass.th}>Method</th>
                      <th className={`${tableClass.th} text-right`}>Amount</th>
                      <th className={tableClass.th}>Status</th>
                      <th className={tableClass.th}><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.refunds.map((r) => (
                      <tr key={r.id} className={tableClass.row}>
                        <td className={`${tableClass.td} font-semibold text-slate-900`}>{r.reference}</td>
                        <td className={tableClass.td}>{r.method === "mtn" ? "MTN Mobile Money" : r.method === "card" ? "Card" : "Airtel Money"}</td>
                        <td className={`${tableClass.td} text-right font-semibold tabular-nums`}>{formatMoney(r.amount)}</td>
                        <td className={tableClass.td}>
                          <Badge tone={r.status === "failed" ? "danger" : "info"}>{r.status === "failed" ? "Failed" : "On its way"}</Badge>
                          {r.note && <p className="mt-1 max-w-48 text-xs text-slate-500">{r.note}</p>}
                        </td>
                        <td className={tableClass.td}>
                          <div className="flex justify-end"><RowAction tone="approve" icon={RefreshCw} label={r.status === "failed" ? "Try again" : "Check"} onClick={() => askRefund(r)} /></div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* ---------- Wallets ---------- */}
      {tab === "wallets" && (
        <Panel
          flush
          title={`${wallets.length} wallets`}
          description={`We owe ${formatMoney(wallets.reduce((n, w) => n + Math.max(w.available, 0), 0))} across these. "Paid out" is everything paid so far, and "In period" is paid during the period below.`}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <FilterTabs<"all" | "seller" | "vet"> label="Wallet owner" value={walletKind} onChange={setWalletKind} options={[{ id: "all", label: "All" }, { id: "seller", label: "Sellers" }, { id: "vet", label: "Vets" }]} />
              <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={owedOnly} onChange={(e) => setOwedOnly(e.target.checked)} className="h-4 w-4 accent-indigo-600" /> Owed only</label>
              <select aria-label="Paid in period" value={period} onChange={(e) => setPeriod(e.target.value as PeriodId)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500">
                {periodOptions.filter((o) => o.id !== "month").map((o) => <option key={o.id} value={o.id}>Paid: {o.label}</option>)}
              </select>
              <SearchBox value={walletSearch} onChange={setWalletSearch} placeholder="Search wallets…" label="Search wallets" />
            </div>
          }
        >
          <div className={tableClass.wrap}>
            <table className={tableClass.table}>
              <thead>
                <tr>
                  <th className={tableClass.th}>Wallet</th>
                  <th className={`${tableClass.th} text-right`}>We owe (available)</th>
                  <th className={`${tableClass.th} text-right`}>Held for orders</th>
                  <th className={`${tableClass.th} text-right`}>Earned</th>
                  <th className={`${tableClass.th} text-right`}>Fees</th>
                  <th className={`${tableClass.th} text-right`}>Paid out</th>
                  <th className={`${tableClass.th} text-right`}>In period</th>
                  <th className={tableClass.th}>Last activity</th>
                  <th className={tableClass.th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {wallets.length === 0 && <EmptyRow colSpan={9}>No wallets match this view.</EmptyRow>}
                {wallets.map((w) => (
                  <tr key={w.key} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900">{w.name} <Badge tone={w.kind === "vet" ? "indigo" : "neutral"} className="ml-1">{w.kind === "vet" ? "Vet" : "Seller"}</Badge></p>
                      {w.email && <p className="text-xs text-slate-500">{w.email}</p>}
                    </td>
                    <td className={`${tableClass.td} text-right font-semibold tabular-nums ${w.available > 0 ? "text-emerald-700" : ""}`}>{formatMoney(w.available)}</td>
                    <td className={`${tableClass.td} text-right tabular-nums`}>{formatMoney(w.held)}</td>
                    <td className={`${tableClass.td} text-right tabular-nums`}>{formatMoney(w.earned)}</td>
                    <td className={`${tableClass.td} text-right tabular-nums`}>{formatMoney(w.fees)}</td>
                    <td className={`${tableClass.td} text-right tabular-nums`}>{formatMoney(w.paidOut)}</td>
                    <td className={`${tableClass.td} text-right tabular-nums`}>{formatMoney(paidInPeriod(w.key))}</td>
                    <td className={`${tableClass.td} whitespace-nowrap text-xs text-slate-500`}>{w.lastActivity ? formatDateTime(w.lastActivity) : "No activity"}</td>
                    <td className={tableClass.td}>
                      <div className="flex justify-end">
                        <RowAction tone="approve" icon={Banknote} label="Pay out" onClick={() => w.available > 0 && askWalletPayout(w)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* ---------- Payouts ---------- */}
      {tab === "payouts" && (
        <Panel
          flush
          title="Payouts"
          description="Requests to be paid, and payouts already made. Approving does not move money. After that, send it with AzamPay or PawaPay (up to the platform limit in Settings, and Airtel only with PawaPay), or send it yourself outside eFarm and choose Sent by hand. Bank accounts and big amounts are always sent by hand. The money leaves the wallet when a gateway confirms it, or when you mark it sent."
          action={<FilterTabs<"all" | PayoutRow["status"]> label="Payout status" value={payoutStatus} onChange={setPayoutStatus} options={[{ id: "all", label: "All" }, { id: "pending", label: "Waiting" }, { id: "approved", label: "Approved" }, { id: "processing", label: "Sending" }, { id: "paid", label: "Paid" }, { id: "rejected", label: "Rejected" }]} />}
        >
          <div className={tableClass.wrap}>
            <table className={tableClass.table}>
              <thead>
                <tr>
                  <th className={tableClass.th}>Payout</th>
                  <th className={tableClass.th}>For</th>
                  <th className={tableClass.th}>Requested</th>
                  <th className={`${tableClass.th} text-right`}>Amount</th>
                  <th className={tableClass.th}>Status</th>
                  <th className={tableClass.th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {payouts.length === 0 && <EmptyRow colSpan={6}>No payouts in this view. Use Pay out on the Wallets tab to pay someone now.</EmptyRow>}
                {payouts.map((p) => (
                  <tr key={p.id} className={tableClass.row}>
                    <td className={`${tableClass.td} font-semibold text-slate-900`}>{p.code}</td>
                    <td className={tableClass.td}>
                      {p.ownerName}<span className="ml-2 text-xs capitalize text-slate-500">{p.ownerKind}</span>
                      {p.method === "bank" ? (
                        <p className="text-xs text-slate-500">
                          Bank transfer{p.bank ? `: ${p.bank.bankName}, ${p.bank.accountName}, ${p.bank.accountNumber}, SWIFT ${p.bank.swiftCode}${p.bank.branch ? `, ${p.bank.branch}` : ""}, ${p.bank.bankCountry}` : p.account ? `: ${p.account}` : ""}
                        </p>
                      ) : (
                        p.account && <p className="text-xs text-slate-500">Mobile money {p.account}</p>
                      )}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDateTime(p.requestedAt)}{p.resolvedAt && <p className="text-xs text-slate-400">Closed {formatDateTime(p.resolvedAt)}</p>}</td>
                    <td className={`${tableClass.td} text-right font-semibold tabular-nums`}>{formatMoney(p.amount)}{p.fee > 0 && <p className="text-xs font-normal text-slate-500">Sends {formatMoney(p.amount - p.fee)} after a {formatMoney(p.fee)} fee</p>}</td>
                    <td className={tableClass.td}>
                      <Badge tone={payoutTone[p.status]}>{payoutLabel[p.status]}</Badge>
                      {p.status === "approved" && p.failure && <p className="mt-1 max-w-48 text-xs text-rose-600">Last try failed: {p.failure}</p>}
                      {p.status === "approved" && p.method === "mobile_money" && p.overLimit && <p className="mt-1 max-w-48 text-xs text-amber-700">Too big for the platform: send it by hand.</p>}
                    </td>
                    <td className={tableClass.td}>
                      <div className="flex justify-end gap-2">
                        {p.status === "pending" && <RowAction tone="approve" icon={Check} label="Approve" onClick={() => askPayout(p, "approve")} />}
                        {p.status === "approved" && p.method === "mobile_money" && !p.overLimit && <RowAction tone="approve" icon={Banknote} label="Send with AzamPay" onClick={() => askPayout(p, "send_azampay")} />}
                        {p.status === "approved" && p.method === "mobile_money" && !p.overLimit && <RowAction tone="approve" icon={Banknote} label="Send with PawaPay" onClick={() => askPayout(p, "send_pawapay")} />}
                        {p.status === "approved" && <RowAction tone="approve" icon={Check} label={p.method === "bank" ? "Transferred by hand" : "Sent by hand"} onClick={() => askPayout(p, "manual")} />}
                        {p.status === "processing" && <RowAction icon={RefreshCw} label={revealing ? "…" : "Check status"} onClick={() => checkPayout(p.id)} />}
                        {(p.status === "pending" || p.status === "approved") && <RowAction tone="danger" icon={X} label="Reject" onClick={() => askPayout(p, "reject")} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* ---------- Transactions ---------- */}
      {tab === "transactions" && (
        <Panel
          flush
          title="Every transaction"
          description="Wallet entries, escrow movements and gateway payments (MTN, Airtel and card). Each one says which channel it moved through."
          action={
            <div className="flex flex-wrap items-center gap-3">
              <FilterTabs<"all" | LedgerEntry["group"]> label="Transaction type" value={ledgerGroup} onChange={(g) => { setLedgerGroup(g); setShown(100); }} options={[{ id: "all", label: "All" }, { id: "in", label: "Money in" }, { id: "fee", label: "Fees" }, { id: "payout", label: "Payouts" }, { id: "refund", label: "Refunds" }, { id: "escrow", label: "Escrow" }]} />
              <select aria-label="Channel" value={ledgerChannel} onChange={(e) => { setLedgerChannel(e.target.value as typeof ledgerChannel); setShown(100); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="all">All channels</option>
                <option value="Wallet">Wallet</option>
                <option value="Escrow">Escrow</option>
                <option value="Gateway">Gateway (MTN, Airtel and card)</option>
              </select>
              <SearchBox value={ledgerSearch} onChange={(v) => { setLedgerSearch(v); setShown(100); }} placeholder="Search…" label="Search transactions" />
              <button type="button" onClick={() => downloadCsv(ledger)} disabled={ledger.length === 0} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download className="h-3.5 w-3.5" aria-hidden /> CSV</button>
            </div>
          }
        >
          <div className="flex flex-wrap gap-x-8 gap-y-1 border-b border-slate-100 px-5 py-3 text-sm text-slate-600">
            <span>{ledger.length.toLocaleString("en-US")} transactions</span>
            <span>In <strong className="text-slate-900">{formatMoney(sum(ledger, (e) => e.group === "in" && e.status === "completed"))}</strong></span>
            <span>Fees <strong className="text-slate-900">{formatMoney(-sum(ledger, (e) => e.group === "fee" && e.status === "completed"))}</strong></span>
            <span>Paid out <strong className="text-slate-900">{formatMoney(-sum(ledger, (e) => e.group === "payout" && e.status === "completed"))}</strong></span>
          </div>
          <div className={tableClass.wrap}>
            <table className={tableClass.table}>
              <thead>
                <tr>
                  <th className={tableClass.th}>Date</th>
                  <th className={tableClass.th}>Type</th>
                  <th className={tableClass.th}>Who</th>
                  <th className={tableClass.th}>Reference</th>
                  <th className={tableClass.th}>Details</th>
                  <th className={tableClass.th}>Channel</th>
                  <th className={`${tableClass.th} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {ledger.length === 0 && <EmptyRow colSpan={7}>No transactions in this view.</EmptyRow>}
                {ledger.slice(0, shown).map((e) => (
                  <tr key={e.id} className={tableClass.row}>
                    <td className={`${tableClass.td} whitespace-nowrap text-xs text-slate-500`}>{formatDateTime(e.at)}</td>
                    <td className={tableClass.td}><Badge tone={e.group === "in" ? "success" : e.group === "fee" ? "warning" : e.group === "payout" ? "indigo" : e.group === "refund" ? "danger" : "info"}>{e.label}</Badge>{e.status !== "completed" && <span className="ml-1 text-xs text-slate-400">{e.status}</span>}</td>
                    <td className={tableClass.td}>{e.party}<span className="ml-2 text-xs text-slate-400">{e.partyKind}</span></td>
                    <td className={`${tableClass.td} whitespace-nowrap font-mono text-xs`}>{e.reference ?? "-"}</td>
                    <td className={`${tableClass.td} max-w-xs text-slate-600`}>{e.description}</td>
                    <td className={`${tableClass.td} text-xs text-slate-500`}>{e.channel}</td>
                    <td className={cn(tableClass.td, "whitespace-nowrap text-right font-semibold tabular-nums", e.amount < 0 ? "text-slate-800" : "text-emerald-700")}>{e.amount > 0 ? "+" : ""}{formatMoney(e.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ledger.length > shown && (
            <div className="border-t border-slate-100 p-4 text-center">
              <button type="button" onClick={() => setShown((n) => n + 100)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Show 100 more</button>
            </div>
          )}
        </Panel>
      )}

      <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Payments come in through AzamPay (cards, MTN) and PawaPay (the backup for MTN, and Airtel). Payouts go out to MTN and Airtel numbers. See Payment gateways for which is active.</p>

      <ConfirmWithPassword request={confirm} onClose={() => setConfirm(undefined)} onFinished={finished} />
    </>
  );
}
