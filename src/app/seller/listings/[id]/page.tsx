import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardList, Eye, PawPrint } from "lucide-react";
import { Card, StatTile } from "@/components/dashboard/ui";
import { PreorderMeter, StockMeter } from "@/components/farm/StockMeter";
import { animalCategoryEmoji } from "@/data/categories";
import { formatDate } from "@/lib/farm";
import { listingStatusInfo } from "@/lib/sellerListings";
import { formatMoney } from "@/lib/utils";
import { getMyListing } from "@/server/dal/sellerListings";
import { getSettings } from "@/server/dal/settings";
import { requireSession } from "@/server/session";

export const metadata = { title: "Listing | eFarm" };

export default function ListingDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/seller/listings" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> All listings
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <ListingDetails params={params} />
      </Suspense>
    </>
  );
}

async function ListingDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession("seller");
  const [l, settings] = await Promise.all([getMyListing(session, id), getSettings()]);
  if (!l) notFound();

  const status = listingStatusInfo[l.status];
  const fee = l.price ? Math.round((l.price * settings.sellerFeePct) / 100) : 0;
  const details: [string, string][] = [
    ["Type", l.typeLabel],
    ["Breed", l.breed || "Not set"],
    ["Animal ID", l.animalId ?? "Not linked"],
    ["Listed", formatDate(l.listedOn)],
    ["Minimum order", String(l.minOrder)],
    ...(l.expected ? ([["Expected", `${formatDate(l.expected.date)} (${l.expected.quantity.toLocaleString("en-US")} animals)`]] as [string, string][]) : []),
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-white p-5 shadow-soft">
        <span aria-hidden className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary-100 text-5xl">{animalCategoryEmoji(l.categoryId)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight">{l.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>{status.label}</span>
            {l.price == null ? "Free adoption" : `${formatMoney(l.price)} ${l.listingType === "individual" ? "" : "per animal"}`}
          </p>
        </div>
        {l.publicHref && <Link href={l.publicHref} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50"><Eye className="h-4 w-4" aria-hidden /> See it as a buyer</Link>}
      </section>

      {l.status !== "active" && status.hint && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{l.status === "flagged" && l.flagReason ? `${status.hint} Reason: ${l.flagReason}` : status.hint}</p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatTile label="Orders" value={l.orders} tint="bg-primary-100" icon={ClipboardList} />
        <StatTile label="Requests to review" value={l.openOrders} tint="bg-amber-100" icon={ClipboardList} />
        <StatTile label="Animals available" value={l.listingType === "batch" ? l.stock.available.toLocaleString("en-US") : l.status === "active" ? 1 : 0} tint="bg-sky-100" icon={PawPrint} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Details">
          <dl className="divide-y divide-neutral-100 text-sm">
            {details.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-neutral-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
          </dl>
          {l.listingType === "batch" && <div className="mt-4"><StockMeter stock={l.stock} /></div>}
          {l.expected && <div className="mt-4"><PreorderMeter preordered={l.expected.preordered} expected={l.expected.quantity} /></div>}
        </Card>

        <Card title="What you get">
          {l.price == null ? (
            <p className="text-sm text-neutral-600">This is a free adoption, so there is no payment to you.</p>
          ) : (
            <>
              <dl className="divide-y divide-neutral-100 text-sm">
                <div className="flex justify-between py-2.5"><dt className="text-neutral-500">Price</dt><dd className="font-medium">{formatMoney(l.price)}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-neutral-500">eFarm fee ({settings.sellerFeePct}%)</dt><dd className="font-medium">- {formatMoney(fee)}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="font-semibold">You receive</dt><dd className="font-bold text-primary-700">{formatMoney(l.price - fee)}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-neutral-500">The fee is taken when the money is released to your wallet. The gateway&apos;s collection cost comes out of eFarm&apos;s share, not yours.</p>
            </>
          )}
          <Link href="/seller/farm/orders" className="mt-4 inline-block rounded-full bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Open orders</Link>
        </Card>
      </div>
    </div>
  );
}
