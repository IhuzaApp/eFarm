import { ArrowDownLeft, ArrowUpRight, Clock, TrendingUp, Wallet } from "lucide-react";
import { Card, PageHeader, StatTile } from "@/components/dashboard/ui";
import PayoutRequest, { PayoutHistory } from "@/components/payments/PayoutRequest";
import { formatDate } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";
import { getMyPayouts } from "@/server/dal/payments";
import { getProfile } from "@/server/dal/profile";
import { getVetWallet } from "@/server/dal/vets";
import { requireSession } from "@/server/session";

export const metadata = { title: "Wallet | eFarm" };

export default async function VetWalletPage() {
  const session = await requireSession("vet");
  const [wallet, payouts, profile] = await Promise.all([getVetWallet(session), getMyPayouts(session), getProfile(session)]);

  return (
    <div className="space-y-6">
      <PageHeader title="Wallet" subtitle="Visit fees paid to you, and fees still held until customers give you their code." />

      <section className="relative overflow-hidden rounded-[2rem] bg-primary-600 p-6 text-white sm:p-8">
        <span aria-hidden className="absolute -bottom-8 -right-4 select-none text-[9rem] leading-none opacity-20">💰</span>
        <p className="text-sm font-medium text-primary-100">Available balance</p>
        <p className="mt-1 text-5xl font-extrabold tracking-tight">{formatMoney(wallet.balance)}</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-primary-50"><Clock className="h-4 w-4" aria-hidden /> {formatMoney(wallet.pending)} held, released when a customer gives you their code</p>
        <div className="mt-6">
          <PayoutRequest requestable={payouts.requestable} fees={payouts.fees} minAmount={payouts.minAmount} defaultPhone={payouts.lastAccount ?? profile?.phone} />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatTile label="Total earned" value={formatMoney(wallet.earned)} tint="bg-primary-100" icon={TrendingUp} />
        <StatTile label="Platform fees" value={formatMoney(wallet.fees)} tint="bg-amber-100" icon={Wallet} />
        <StatTile label="Held" value={formatMoney(wallet.pending)} tint="bg-accent-100" icon={Clock} />
      </div>

      <PayoutHistory recent={payouts.recent} />


      <Card title="Transactions">
        {wallet.entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">No payments yet. They appear here when a customer gives you their code after a visit.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {wallet.entries.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", t.amount >= 0 ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-600")}>
                  {t.amount >= 0 ? <ArrowDownLeft className="h-5 w-5" aria-hidden /> : <ArrowUpRight className="h-5 w-5" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{t.description}</p>
                  <p className="text-xs text-neutral-500">{formatDate(t.at.slice(0, 10))}{t.counterparty && ` · Paid by ${t.counterparty}`}</p>
                </div>
                <p className={cn("shrink-0 font-bold", t.amount >= 0 ? "text-primary-700" : "text-neutral-800")}>{t.amount >= 0 ? "+" : ""}{formatMoney(t.amount)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
