"use client";

import { useState } from "react";
import { Check, CircleDollarSign, Clock, Eye, Landmark, Lock, Undo2 } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, KpiCard, Panel, RowAction, tableClass, type Tone } from "@/components/admin/ui";
import { adminPayouts, gmvByMonth, type AdminPayout } from "@/data/admin";
import { PLATFORM_FEE_RATE } from "@/data/dashboard";
import { MAX_CODE_ATTEMPTS, escrowRecords, formatCode, type EscrowRecord, type EscrowStatus } from "@/data/escrow";
import { formatDate } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";

const statusTone: Record<AdminPayout["status"], Tone> = { Pending: "warning", Approved: "info", Paid: "success" };
const escrowTone: Record<EscrowStatus, Tone> = { Held: "info", Released: "success", Refunded: "neutral" };

export default function AdminFinancePage() {
  const decisions = useAdminStore((s) => s.decisions);
  const outcomes = useAdminStore((s) => s.escrow);
  const attempts = useAdminStore((s) => s.attempts);
  const decide = useAdminStore((s) => s.decide);
  const releaseEscrow = useAdminStore((s) => s.releaseEscrow);
  const refundEscrow = useAdminStore((s) => s.refundEscrow);
  const revealCode = useAdminStore((s) => s.revealCode);
  const [shown, setShown] = useState<Record<string, boolean>>({});

  const statusOf = (p: AdminPayout): AdminPayout["status"] => (decisions[`payout:${p.id}`] as AdminPayout["status"] | undefined) ?? p.status;
  const escrowStatus = (e: EscrowRecord): EscrowStatus => (decisions[`escrow:${e.orderId}`] as EscrowStatus | undefined) ?? e.status;

  const pending = adminPayouts.filter((p) => statusOf(p) === "Pending");
  const pendingTotal = pending.reduce((n, p) => n + p.amount, 0);
  const paidTotal = adminPayouts.filter((p) => statusOf(p) === "Paid").reduce((n, p) => n + p.amount, 0);
  const held = escrowRecords.filter((e) => escrowStatus(e) === "Held");
  const heldTotal = held.reduce((n, e) => n + e.amount, 0);
  const latest = gmvByMonth[gmvByMonth.length - 1];

  const approve = (p: AdminPayout) => decide(`payout:${p.id}`, "Approved", { action: "Approved payout", target: `${p.id}, ${p.seller} (${formatMoney(p.amount)})`, area: "Finance" });
  const show = (orderId: string) => {
    revealCode(orderId);
    setShown((s) => ({ ...s, [orderId]: true }));
  };

  return (
    <>
      <AdminPageHeader title="Finance" description="Marketplace volume, payments held for orders, platform fees and seller payouts." />
      <DemoNotice>Sample figures. Online payments are not enabled yet, so nothing here reflects real money.</DemoNotice>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label={`Volume (${latest.month})`} value={formatMoney(latest.amount).replace(".00", "")} icon={CircleDollarSign} tone="success" />
        <KpiCard label="Held for orders" value={formatMoney(heldTotal)} hint={`${held.length} payment${held.length === 1 ? "" : "s"} waiting for a code`} icon={Lock} tone="info" />
        <KpiCard label="Platform fees" value={formatMoney(latest.amount * PLATFORM_FEE_RATE).replace(".00", "")} hint={`${PLATFORM_FEE_RATE * 100}% fee rate`} icon={Landmark} tone="indigo" />
        <KpiCard label="Awaiting approval" value={formatMoney(pendingTotal)} hint={`${pending.length} payout${pending.length === 1 ? "" : "s"}`} icon={Clock} tone="warning" />
        <KpiCard label="Paid out" value={formatMoney(paidTotal)} hint="Recent payouts" icon={Check} tone="info" />
      </div>

      <div className="mt-6">
        <Panel title="Payments held for orders" description="The buyer gets a confirmation code. When the seller enters it, the payment is released to their wallet. You can also release or refund a payment yourself." flush>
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
                {escrowRecords.map((e) => {
                  const status = escrowStatus(e);
                  const tries = attempts[e.orderId] ?? 0;
                  const outcome = outcomes[e.orderId];
                  return (
                    <tr key={e.orderId} className={tableClass.row}>
                      <td className={tableClass.td}>
                        <p className="font-semibold text-slate-900">{e.orderId}</p>
                        <p className="max-w-56 text-xs text-slate-500">{e.item}</p>
                      </td>
                      <td className={tableClass.td}><p>{e.buyer}</p><p className="text-xs text-slate-500">to {e.seller}</p></td>
                      <td className={`${tableClass.td} text-right font-semibold`}>{formatMoney(e.amount)}</td>
                      <td className={tableClass.td}>
                        {status === "Held" ? (
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold tracking-widest">{shown[e.orderId] ? formatCode(e.code) : "••• •••"}</span>
                            {!shown[e.orderId] && <RowAction icon={Eye} label="Show" onClick={() => show(e.orderId)} />}
                            {tries > 0 && <span className="text-xs text-amber-700">{tries} of {MAX_CODE_ATTEMPTS} tries used</span>}
                          </div>
                        ) : <span className="text-xs text-slate-400">Used</span>}
                      </td>
                      <td className={tableClass.td}>
                        <Badge tone={escrowTone[status]}>{status}</Badge>
                        {status === "Released" && <p className="mt-1 text-xs text-slate-500">{outcome?.by ?? e.releasedBy}</p>}
                        {e.note && status === "Held" && <p className="mt-1 max-w-48 text-xs text-amber-700">{e.note}</p>}
                      </td>
                      <td className={tableClass.td}>
                        {status === "Held" && (
                          <div className="flex justify-end gap-2">
                            <RowAction tone="approve" icon={Check} label="Release" onClick={() => releaseEscrow(e.orderId, "Admin")} />
                            <RowAction tone="danger" icon={Undo2} label="Refund" onClick={() => refundEscrow(e.orderId)} />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Seller payouts" description="Approve requests once the buyer has confirmed receipt." className="xl:col-span-2" flush>
          <div className={tableClass.wrap}>
            <table className={tableClass.table}>
              <thead>
                <tr>
                  <th className={tableClass.th}>Payout</th>
                  <th className={tableClass.th}>Seller</th>
                  <th className={tableClass.th}>Requested</th>
                  <th className={`${tableClass.th} text-right`}>Amount</th>
                  <th className={tableClass.th}>Status</th>
                  <th className={tableClass.th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {adminPayouts.map((p) => {
                  const status = statusOf(p);
                  return (
                    <tr key={p.id} className={tableClass.row}>
                      <td className={`${tableClass.td} font-semibold text-slate-900`}>{p.id}</td>
                      <td className={tableClass.td}>{p.seller}</td>
                      <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(p.requested)}</td>
                      <td className={`${tableClass.td} text-right font-semibold`}>{formatMoney(p.amount)}</td>
                      <td className={tableClass.td}><Badge tone={statusTone[status]}>{status}</Badge></td>
                      <td className={tableClass.td}><div className="flex justify-end">{status === "Pending" && <RowAction tone="approve" icon={Check} label="Approve" onClick={() => approve(p)} />}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Volume and fees by month" flush>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Month</th>
                <th className={`${tableClass.th} text-right`}>Volume</th>
                <th className={`${tableClass.th} text-right`}>Fees</th>
              </tr>
            </thead>
            <tbody>
              {[...gmvByMonth].reverse().map((m) => (
                <tr key={m.month} className={tableClass.row}>
                  <td className={tableClass.td}>{m.month}</td>
                  <td className={`${tableClass.td} text-right`}>{formatMoney(m.amount).replace(".00", "")}</td>
                  <td className={`${tableClass.td} text-right`}>{formatMoney(m.amount * PLATFORM_FEE_RATE).replace(".00", "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </>
  );
}
