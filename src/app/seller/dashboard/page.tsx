import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BadgeCheck, Clock, FileText, Inbox, Landmark, PawPrint, Wallet } from "lucide-react";
import { Card, StatTile } from "@/components/dashboard/ui";
import { formatDate } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import { listMyAnimalPhotos } from "@/server/dal/media";
import { getSellerOrders, getSellerWallet } from "@/server/dal/orders";
import { getProfile } from "@/server/dal/profile";
import { requireSession } from "@/server/session";

export default async function SellerDashboardPage() {
  const session = await requireSession("seller");
  const [profile, wallet, orders, animals] = await Promise.all([getProfile(session), getSellerWallet(session), getSellerOrders(session), listMyAnimalPhotos(session)]);

  const waiting = orders.filter((o) => o.status === "Requested");
  const verified = profile?.seller?.verified ?? false;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary-600 text-white p-6 sm:p-8">
        <span aria-hidden className="absolute -right-4 -bottom-8 text-[9rem] leading-none opacity-20 select-none">💰</span>
        <p className="text-primary-100 text-sm font-medium">Seller dashboard</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight">{profile?.businessName || session.name}</h1>
        <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <p className="text-sm text-primary-100">Available balance</p>
            <p className="text-4xl font-extrabold tracking-tight">{formatMoney(wallet.available)}</p>
          </div>
          <p className="text-sm text-primary-50 flex items-center gap-1.5"><Clock className="w-4 h-4" /> {formatMoney(wallet.pending)} pending</p>
          <Link href="/seller/wallet" className="rounded-full bg-accent-500 hover:bg-accent-600 transition-colors px-6 py-2.5 text-sm font-semibold">Open wallet</Link>
        </div>
      </section>

      {!verified && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-3xl bg-amber-50 p-5 text-amber-900">
          <FileText className="h-5 w-5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1 text-sm"><strong>Your seller profile is waiting for verification.</strong> Upload your documents so the eFarm support team can check it. Listings go live once you are verified.</p>
          <Link href="/seller/settings" className="rounded-full bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700">Upload documents</Link>
        </div>
      )}
      {verified && (
        <p className="flex items-center gap-2 text-sm text-primary-700"><BadgeCheck className="h-4 w-4" aria-hidden /> Verified seller</p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Animals registered" value={animals.length} tint="bg-primary-100" icon={PawPrint} />
        <StatTile label="Orders to review" value={waiting.length} tint="bg-accent-100" icon={Inbox} />
        <StatTile label="Payments held" value={wallet.held.length} tint="bg-sky-100" icon={Landmark} />
        <StatTile label="Total earned" value={formatMoney(wallet.earned)} tint="bg-rose-100" icon={Wallet} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent orders">
          {orders.length === 0 ? (
            <p className="rounded-2xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">No orders yet. When a buyer pays, the money is held until they give you their confirmation code.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {orders.slice(0, 4).map((o) => (
                <li key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{o.buyer} <span className="font-normal text-neutral-500">· {o.listingTitle}</span></p>
                    <p className="text-sm text-neutral-500">{formatDate(o.date)} · {o.status}</p>
                  </div>
                  <Link href="/seller/farm/orders" className="rounded-full bg-primary-600 text-white px-4 py-1.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Open</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Latest wallet activity">
          {wallet.transactions.length === 0 ? (
            <p className="rounded-2xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Nothing in your wallet yet. After a buyer pays and you enter their confirmation code, the sale shows up here, minus our fee.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {wallet.transactions.slice(0, 4).map((t) => (
                <li key={t.id} className="py-3 flex items-center gap-3">
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center ${t.amount >= 0 ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-600"}`}>
                    {t.amount >= 0 ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{t.description}</p>
                    <p className="text-xs text-neutral-500">{formatDate(t.date.slice(0, 10))}</p>
                  </div>
                  <p className={`text-sm font-bold ${t.amount >= 0 ? "text-primary-700" : "text-neutral-700"}`}>{t.amount >= 0 ? "+" : ""}{formatMoney(t.amount)}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/seller/wallet" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline"><Wallet className="w-4 h-4" /> Open wallet</Link>
        </Card>
      </div>

      <p className="text-sm text-neutral-600">
        Fees and how you get paid: <Link href="/sell" className="font-semibold text-primary-700 hover:underline">read the seller terms</Link>.
      </p>
    </div>
  );
}
