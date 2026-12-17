import Link from "next/link";
import { Boxes, CalendarClock, ClipboardList, Eye, Plus, Tractor } from "lucide-react";
import { PageHeader, StatTile } from "@/components/dashboard/ui";
import { EmptyState } from "@/components/farm/StateViews";
import { PreorderMeter, StockMeter } from "@/components/farm/StockMeter";
import { animalCategoryEmoji } from "@/data/categories";
import { listingStatusInfo } from "@/lib/sellerListings";
import { formatMoney } from "@/lib/utils";
import { listMyListings } from "@/server/dal/sellerListings";
import { requireSession } from "@/server/session";

export const metadata = { title: "Listings | eFarm" };

export default async function SellerListingsPage() {
  const session = await requireSession("seller");
  const listings = await listMyListings(session);

  const live = listings.filter((l) => l.status === "active");
  const available = live.reduce((n, l) => n + (l.listingType === "batch" ? l.stock.available : l.listingType === "individual" ? 1 : 0), 0);
  const held = live.reduce((n, l) => n + (l.listingType === "batch" ? l.stock.reserved : l.listingType === "upcoming" ? (l.expected?.preordered ?? 0) : 0), 0);
  const requests = listings.reduce((n, l) => n + l.openOrders, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Listings"
        subtitle="Animals you offer for sale. A listing goes live when the eFarm team verifies the animal, and it shows in Explore from then on."
        action={<Link href="/seller/animals/add" className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors"><Plus className="w-4 h-4" aria-hidden /> Register an animal to sell</Link>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Listings" value={listings.length} tint="bg-primary-100" icon={Tractor} />
        <StatTile label="Animals available" value={available.toLocaleString("en-US")} tint="bg-sky-100" icon={Boxes} />
        <StatTile label="Reserved or pre-ordered" value={held.toLocaleString("en-US")} tint="bg-accent-100" icon={CalendarClock} />
        <StatTile label="Requests to review" value={requests} tint="bg-amber-100" icon={ClipboardList} />
      </div>

      {listings.length === 0 ? (
        <EmptyState emoji="🐾" title="No listings yet" text="Register an animal and offer it for sale. Once the eFarm team verifies it, it appears here and in Explore." action={{ href: "/seller/animals/add", label: "Register an animal to sell" }} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {listings.map((l) => {
            const status = listingStatusInfo[l.status];
            return (
              <li key={l.id} className="bg-white rounded-3xl p-5 shadow-soft hover:shadow-lift transition-shadow flex flex-col">
                <div className="flex items-start gap-4">
                  <span className="w-16 h-16 rounded-2xl bg-primary-100 flex items-center justify-center text-4xl shrink-0" aria-hidden>{animalCategoryEmoji(l.categoryId)}</span>
                  <div className="flex-1 min-w-0">
                    <h2 className="font-bold text-lg leading-tight">{l.title}</h2>
                    <p className="text-sm text-neutral-600">{[l.breed, l.animalId].filter(Boolean).join(" · ")}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700">{l.typeLabel}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>{status.label}</span>
                    </div>
                  </div>
                </div>
                {l.status !== "active" && status.hint && <p className="mt-3 text-sm text-neutral-600">{l.status === "flagged" && l.flagReason ? `${status.hint} Reason: ${l.flagReason}` : status.hint}</p>}
                {l.listingType === "batch" && <div className="mt-4"><StockMeter stock={l.stock} /></div>}
                {l.expected && <div className="mt-4"><PreorderMeter preordered={l.expected.preordered} expected={l.expected.quantity} /></div>}
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-2xl bg-neutral-50 py-2"><dt className="text-xs text-neutral-500">Orders</dt><dd className="font-bold">{l.orders}</dd></div>
                  <div className="rounded-2xl bg-neutral-50 py-2"><dt className="text-xs text-neutral-500">To review</dt><dd className="font-bold">{l.openOrders}</dd></div>
                  <div className="rounded-2xl bg-neutral-50 py-2"><dt className="text-xs text-neutral-500">Min order</dt><dd className="font-bold">{l.minOrder}</dd></div>
                </dl>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <div>
                    <p className="font-bold text-primary-700">{l.price == null ? "Free adoption" : formatMoney(l.price)}</p>
                    <p className="text-xs text-neutral-500">{l.listingType === "individual" ? "for this animal" : "per animal"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {l.publicHref && <Link href={l.publicHref} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-4 py-2 text-sm font-semibold hover:bg-neutral-50 transition-colors"><Eye className="w-4 h-4" aria-hidden /> Public</Link>}
                    <Link href={`/seller/listings/${l.id}`} className="rounded-full bg-primary-600 text-white px-5 py-2 text-sm font-semibold hover:bg-primary-700 transition-colors">Details</Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
