import Link from "next/link";
import { Boxes, CalendarClock, ClipboardList, Eye, Plus, Tractor } from "lucide-react";
import { PageHeader, StatTile, StatusPill } from "@/components/dashboard/ui";
import { AvailabilityBadge, ListingTypeBadge, SampleDataNote } from "@/components/farm/badges";
import { PreorderMeter, StockMeter } from "@/components/farm/StockMeter";
import { sellerListings, sellerRequests } from "@/data/dashboard";
import { OWN_FARM_ID, farmListings, farmOrders } from "@/data/farm";
import { animalCategoryEmoji } from "@/data/categories";
import { minOrderOf, unitPriceOf } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";

interface Entry {
  key: string;
  href: string;
  publicHref?: string;
  title: string;
  subtitle: string;
  emoji: string;
  price: string;
  priceNote: string;
  badges: React.ReactNode;
  meter?: React.ReactNode;
  metrics: [string, string][];
}

export default function SellerListingsPage() {
  const myFarm = farmListings.filter((l) => l.farm.id === OWN_FARM_ID);
  const myFarmIds = new Set(myFarm.map((l) => l.id));
  const openFarmRequests = farmOrders.filter((o) => myFarmIds.has(o.listingId) && o.status === "Requested");

  const petEntries: Entry[] = sellerListings.map((l) => ({
    key: `pet-${l.id}`,
    href: `/seller/listings/${l.id}`,
    publicHref: l.publicId ? `/pets/${l.publicId}` : undefined,
    title: l.petName,
    subtitle: `${l.breed} · ${l.age} · ${l.gender}`,
    emoji: l.emoji,
    price: l.price ? formatMoney(l.price) : "Adoption",
    priceNote: "for this animal",
    badges: <StatusPill status={l.status} />,
    metrics: [["Views", String(l.views)], ["Saves", String(l.saves)], ["Requests", String(l.requests)]],
  }));

  const farmEntries: Entry[] = myFarm.map((l) => {
    const orders = farmOrders.filter((o) => o.listingId === l.id);
    return {
      key: `farm-${l.id}`,
      href: `/seller/farm/${l.id}`,
      publicHref: `/farm/${l.id}`,
      title: l.title,
      subtitle: `${l.breed} · ${l.ageText}`,
      emoji: animalCategoryEmoji(l.categoryId),
      price: formatMoney(unitPriceOf(l)),
      priceNote: l.type === "individual" ? "for this animal" : `per animal · min ${minOrderOf(l).toLocaleString("en-US")}`,
      badges: (
        <span className="flex flex-wrap items-center gap-2"><ListingTypeBadge type={l.type} className="bg-primary-50! text-primary-700!" /><AvailabilityBadge listing={l} /></span>
      ),
      meter: l.type === "batch" ? <StockMeter stock={l.stock} /> : l.type === "upcoming" ? <PreorderMeter preordered={l.preorderedQuantity} expected={l.expectedQuantity} /> : undefined,
      metrics:
        l.type === "batch"
          ? [["Available", l.stock.available.toLocaleString("en-US")], ["Reserved", l.stock.reserved.toLocaleString("en-US")], ["Orders", String(orders.length)]]
          : l.type === "upcoming"
            ? [["Expected", l.expectedQuantity.toLocaleString("en-US")], ["Pre-ordered", l.preorderedQuantity.toLocaleString("en-US")], ["Orders", String(orders.length)]]
            : [["Status", l.sold ? "Sold" : "Available"], ["Min order", "1"], ["Orders", String(orders.length)]],
    };
  });

  const entries = [...petEntries, ...farmEntries].sort((a, b) => a.title.localeCompare(b.title));

  const available =
    sellerListings.filter((l) => l.status === "Active").length +
    myFarm.reduce((n, l) => n + (l.type === "batch" ? l.stock.available : l.type === "individual" && !l.sold ? 1 : 0), 0);
  const held =
    sellerListings.filter((l) => l.status === "Reserved").length +
    myFarm.reduce((n, l) => n + (l.type === "batch" ? l.stock.reserved : l.type === "upcoming" ? l.preorderedQuantity : 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Listings"
        subtitle="Individual animals, batches and upcoming hatches or births, all in one place. New and edited listings are reviewed before going live."
        action={<Link href="/seller/farm/new" className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors"><Plus className="w-4 h-4" aria-hidden /> New listing</Link>}
      />
      <SampleDataNote>Sample data. Inventory, orders and reservations will come from the backend once it is connected.</SampleDataNote>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Listings" value={entries.length} tint="bg-primary-100" icon={Tractor} />
        <StatTile label="Animals available" value={available.toLocaleString("en-US")} tint="bg-sky-100" icon={Boxes} />
        <StatTile label="Reserved or pre-ordered" value={held.toLocaleString("en-US")} tint="bg-accent-100" icon={CalendarClock} />
        <StatTile label="Requests to review" value={sellerRequests.length + openFarmRequests.length} tint="bg-amber-100" icon={ClipboardList} />
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {entries.map((e) => (
          <li key={e.key} className="bg-white rounded-3xl p-5 shadow-soft hover:shadow-lift transition-shadow flex flex-col">
            <div className="flex items-start gap-4">
              <span className="w-16 h-16 rounded-2xl bg-primary-100 flex items-center justify-center text-4xl shrink-0" aria-hidden>{e.emoji}</span>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-lg leading-tight">{e.title}</h2>
                <p className="text-sm text-neutral-600">{e.subtitle}</p>
                <div className="mt-2">{e.badges}</div>
              </div>
            </div>
            {e.meter && <div className="mt-4">{e.meter}</div>}
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              {e.metrics.map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-neutral-50 py-2"><dt className="text-xs text-neutral-500">{k}</dt><dd className="font-bold">{v}</dd></div>
              ))}
            </dl>
            <div className="mt-4 flex items-center justify-between gap-3 mt-auto pt-4">
              <div>
                <p className="font-bold text-primary-700">{e.price}</p>
                <p className="text-xs text-neutral-500">{e.priceNote}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {e.publicHref && (
                  <Link href={e.publicHref} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-4 py-2 text-sm font-semibold hover:bg-neutral-50 transition-colors"><Eye className="w-4 h-4" aria-hidden /> Public</Link>
                )}
                <Link href={e.href} className="rounded-full bg-primary-600 text-white px-5 py-2 text-sm font-semibold hover:bg-primary-700 transition-colors">Manage</Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
