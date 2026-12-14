import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Clock, Eye, Heart, Inbox, PawPrint, Wallet } from "lucide-react";
import { Card, StatTile } from "@/components/dashboard/ui";
import { sellerListings, sellerRequests, transactions } from "@/data/dashboard";
import { formatMoney } from "@/lib/utils";

export default function SellerDashboardPage() {
  const active = sellerListings.filter((l) => l.status === "Active").length;
  const views = sellerListings.reduce((n, l) => n + l.views, 0);
  const saves = sellerListings.reduce((n, l) => n + l.saves, 0);
  const requests = sellerListings.reduce((n, l) => n + l.requests, 0);
  const available = transactions.filter((t) => t.status === "Completed").reduce((n, t) => n + t.amount, 0);
  const pending = transactions.filter((t) => t.status === "Pending").reduce((n, t) => n + t.amount, 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary-600 text-white p-6 sm:p-8">
        <span aria-hidden className="absolute -right-4 -bottom-8 text-[9rem] leading-none opacity-20 select-none">💰</span>
        <p className="text-primary-100 text-sm font-medium">Seller dashboard</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight">Happy Paws Breeder</h1>
        <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <p className="text-sm text-primary-100">Available balance</p>
            <p className="text-4xl font-extrabold tracking-tight">{formatMoney(available)}</p>
          </div>
          <p className="text-sm text-primary-50 flex items-center gap-1.5"><Clock className="w-4 h-4" /> {formatMoney(pending)} pending</p>
          <Link href="/seller/wallet" className="rounded-full bg-accent-500 hover:bg-accent-600 transition-colors px-6 py-2.5 text-sm font-semibold">Open wallet</Link>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Active listings" value={active} tint="bg-primary-100" icon={PawPrint} />
        <StatTile label="Total views" value={views.toLocaleString()} tint="bg-sky-100" icon={Eye} />
        <StatTile label="Times saved" value={saves} tint="bg-rose-100" icon={Heart} />
        <StatTile label="Requests received" value={requests} tint="bg-accent-100" icon={Inbox} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent requests">
          <ul className="divide-y divide-neutral-100">
            {sellerRequests.map((r) => (
              <li key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{r.buyer} <span className="font-normal text-neutral-500">· {r.type} for {r.pet}</span></p>
                  <p className="text-sm text-neutral-500">{r.date}</p>
                </div>
                <button className="rounded-full bg-primary-600 text-white px-4 py-1.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Review</button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Latest transactions">
          <ul className="divide-y divide-neutral-100">
            {transactions.slice(0, 4).map((t) => (
              <li key={t.id} className="py-3 flex items-center gap-3">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${t.amount >= 0 ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-600"}`}>
                  {t.amount >= 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{t.description}</p>
                  <p className="text-xs text-neutral-500">{t.date}</p>
                </div>
                <p className={`text-sm font-bold ${t.amount >= 0 ? "text-primary-700" : "text-neutral-700"}`}>{t.amount >= 0 ? "+" : ""}{formatMoney(t.amount)}</p>
              </li>
            ))}
          </ul>
          <Link href="/seller/wallet" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline"><Wallet className="w-4 h-4" /> View all transactions</Link>
        </Card>
      </div>
    </div>
  );
}
