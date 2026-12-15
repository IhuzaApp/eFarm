import { ArrowDownLeft, ArrowUpRight, Banknote, Clock, Download, TrendingUp, Wallet } from "lucide-react";
import { Card, PageHeader, StatTile, StatusPill } from "@/components/dashboard/ui";
import SellerEscrowPanel from "@/components/escrow/SellerEscrowPanel";
import PayoutRequest, { PayoutHistory } from "@/components/payments/PayoutRequest";
import { formatDate } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";
import { getSellerWallet } from "@/server/dal/orders";
import { getMyPayouts } from "@/server/dal/payments";
import { getProfile } from "@/server/dal/profile";
import { getSettings } from "@/server/dal/settings";
import { requireSession } from "@/server/session";

const statusLabel = { pending: "Pending", completed: "Completed", failed: "Failed" } as const;

export default async function WalletPage() {
  const session = await requireSession("seller");
  const [wallet, payouts, profile, settings] = await Promise.all([getSellerWallet(session), getMyPayouts(session), getProfile(session), getSettings()]);
  const max = Math.max(1, ...wallet.monthly.map((m) => m.amount));

  return (
    <div className="space-y-6">
      <PageHeader title="Wallet" subtitle="Money paid to you, your balance and payout history." />

      <section className="relative overflow-hidden rounded-[2rem] bg-primary-600 text-white p-6 sm:p-8">
        <span aria-hidden className="absolute -right-4 -bottom-8 text-[9rem] leading-none opacity-20 select-none">💰</span>
        <p className="text-primary-100 text-sm font-medium">Available balance</p>
        <p className="text-5xl font-extrabold tracking-tight mt-1">{formatMoney(wallet.available)}</p>
        <p className="mt-2 text-sm text-primary-50 flex items-center gap-1.5"><Clock className="w-4 h-4" /> {formatMoney(wallet.pending)} pending, released after the buyer confirms</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <PayoutRequest requestable={payouts.requestable} fees={payouts.fees} minAmount={payouts.minAmount} defaultPhone={payouts.lastAccount ?? profile?.phone} />
          <button className="rounded-full bg-white/15 hover:bg-white/25 transition-colors px-6 py-2.5 text-sm font-semibold inline-flex items-center gap-2"><Download className="w-4 h-4" /> Export statement</button>
        </div>
        {payouts.requestable < wallet.available && <p className="mt-3 text-xs text-primary-100">{formatMoney(wallet.available - payouts.requestable)} is already part of a payout that is waiting or being sent.</p>}
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Total earned" value={formatMoney(wallet.earned)} tint="bg-primary-100" icon={TrendingUp} />
        <StatTile label="Paid out" value={formatMoney(wallet.paidOut)} tint="bg-sky-100" icon={Banknote} />
        <StatTile label="Platform fees" value={formatMoney(wallet.fees)} tint="bg-amber-100" icon={Wallet} />
        <StatTile label="Pending" value={formatMoney(wallet.pending)} tint="bg-accent-100" icon={Clock} />
      </div>

      <SellerEscrowPanel held={wallet.held} feePct={settings.sellerFeePct} />

      <PayoutHistory recent={payouts.recent} />

      <Card title="Sales by month">
        <div className="flex items-end gap-1.5 sm:gap-3 h-48" role="img" aria-label={`Monthly sales: ${wallet.monthly.map((m) => `${m.month} ${formatMoney(m.amount)}`).join(", ")}`}>
          {wallet.monthly.map((m, i) => (
            <div key={`${m.month}-${i}`} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-2">
              <span className="text-[10px] sm:text-xs font-semibold text-neutral-600">{formatMoney(m.amount)}</span>
              <div
                style={{ height: `${(m.amount / max) * 100}%` }}
                className={cn("w-full rounded-t-2xl min-h-2", i === wallet.monthly.length - 1 ? "bg-primary-600" : "bg-primary-200")}
              />
              <span className="text-xs text-neutral-500">{m.month}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Transactions">
        {wallet.transactions.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">No transactions yet. Released payments appear here.</p>
        ) : (
          <>
            <ul className="divide-y divide-neutral-100 md:hidden">
              {wallet.transactions.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <span className={cn("w-10 h-10 rounded-full flex items-center justify-center shrink-0", t.amount >= 0 ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-600")}>
                    {t.amount >= 0 ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{t.description}</p>
                    <p className="text-xs text-neutral-500">{formatDate(t.date)}{t.counterparty && ` · Paid by ${t.counterparty}`}</p>
                    <div className="mt-1"><StatusPill status={statusLabel[t.status]} /></div>
                  </div>
                  <p className={cn("shrink-0 font-bold", t.amount >= 0 ? "text-primary-700" : "text-neutral-800")}>{t.amount >= 0 ? "+" : ""}{formatMoney(t.amount)}</p>
                </li>
              ))}
            </ul>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-500">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Description</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {wallet.transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 pr-4 whitespace-nowrap text-neutral-600">{formatDate(t.date)}</td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0", t.amount >= 0 ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-600")}>
                            {t.amount >= 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                          </span>
                          <div>
                            <p className="font-semibold">{t.description}</p>
                            {t.counterparty && <p className="text-xs text-neutral-500">Paid by {t.counterparty}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4"><StatusPill status={statusLabel[t.status]} /></td>
                      <td className={cn("py-3 text-right font-bold whitespace-nowrap", t.amount >= 0 ? "text-primary-700" : "text-neutral-800")}>
                        {t.amount >= 0 ? "+" : ""}{formatMoney(t.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
