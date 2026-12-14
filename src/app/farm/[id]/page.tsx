import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarClock, MapPin, Star } from "lucide-react";
import CheckoutPanel from "@/components/farm/CheckoutPanel";
import DeliveryOptionsView from "@/components/farm/DeliveryOptionsView";
import HealthRecordsView from "@/components/farm/HealthRecordsView";
import MobileBuyBar from "@/components/farm/MobileBuyBar";
import { PreorderMeter, StockMeter } from "@/components/farm/StockMeter";
import { AvailabilityBadge, ListingTypeBadge } from "@/components/farm/badges";
import PetImage from "@/components/marketplace/PetImage";
import IdChip from "@/components/registry/IdChip";
import { registryIdFor } from "@/data/registry";
import { farmCategoryEmoji, getFarmCategory } from "@/data/farmCategories";
import { farmListings, getFarmListing } from "@/data/farm";
import { daysUntil, formatDateRange, minOrderOf, unitPriceOf } from "@/lib/farm";

export function generateStaticParams() {
  return farmListings.map((l) => ({ id: l.id }));
}

export default function FarmListingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link href="/marketplace" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-6">
        <ArrowLeft className="w-4 h-4" /> Back to marketplace
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <FarmListingDetails params={params} />
      </Suspense>
    </div>
  );
}

async function FarmListingDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = getFarmListing(id);
  if (!listing) notFound();

  const category = getFarmCategory(listing.categoryId);
  const emoji = farmCategoryEmoji(listing.categoryId);

  const facts: [string, string][] = [
    ["Animal", category?.name ?? "Livestock"],
    ["Breed", listing.breed],
    ["Age", listing.ageText],
    ...(listing.type === "individual" ? ([["Gender", listing.gender], ["Purpose", listing.purpose]] as [string, string][]) : []),
    ["Minimum order", listing.type === "individual" ? "1" : minOrderOf(listing).toLocaleString("en-US")],
    ["Location", `${listing.farm.district} (approximate)`],
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-5">
      <div className="min-w-0 lg:col-span-3 space-y-6">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-gradient-to-br from-primary-100 to-accent-100">
          <PetImage src={listing.images[0]} alt={listing.title} emoji={emoji} priority sizes="(min-width: 1024px) 60vw, 100vw" />
        </div>

        <section className="bg-white rounded-3xl p-6 shadow-soft">
          <div className="flex flex-wrap items-center gap-2">
            <ListingTypeBadge type={listing.type} className="bg-primary-50! text-primary-700!" />
            <AvailabilityBadge listing={listing} />
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{listing.title}</h1>
          {registryIdFor("listing-farm", listing.id) && <IdChip id={registryIdFor("listing-farm", listing.id) ?? ""} className="mt-2" />}
          <p className="mt-3 text-neutral-700 leading-relaxed">{listing.description}</p>
          <dl className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-primary-50 rounded-2xl p-3"><dt className="text-neutral-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
        </section>

        {listing.type === "batch" && (
          <section className="bg-white rounded-3xl p-6 shadow-soft">
            <h2 className="font-bold text-lg mb-4">Stock</h2>
            <StockMeter stock={listing.stock} />
          </section>
        )}

        {listing.type === "upcoming" && (
          <section className="bg-white rounded-3xl p-6 shadow-soft">
            <h2 className="font-bold text-lg mb-3 flex items-center gap-2"><CalendarClock className="w-5 h-5 text-accent-600" aria-hidden /> {listing.kind === "hatch" ? "Expected hatch" : "Expected births"}</h2>
            <p className="text-sm">
              <strong>{formatDateRange(listing.expectedDate, listing.expectedLatestDate)}</strong> · in {daysUntil(listing.expectedDate)} days ·{" "}
              {listing.availability === "confirmed" ? "confirmed by the seller" : "estimate only, the date may change"}
            </p>
            <p className="mt-1 text-sm text-neutral-600">About {listing.expectedQuantity.toLocaleString("en-US")} animals expected. These animals do not exist yet, so pre-orders are requests, not guaranteed stock.</p>
            <div className="mt-4"><PreorderMeter preordered={listing.preorderedQuantity} expected={listing.expectedQuantity} /></div>
          </section>
        )}

        <section className="bg-white rounded-3xl p-6 shadow-soft">
          <h2 className="font-bold text-lg mb-4">Health &amp; vaccination records</h2>
          <HealthRecordsView profile={listing.health} />
        </section>

        <section className="bg-white rounded-3xl p-6 shadow-soft">
          <h2 className="font-bold text-lg mb-4">Delivery options</h2>
          <DeliveryOptionsView config={listing.delivery} />
        </section>

        <section className="bg-white rounded-3xl p-6 shadow-soft">
          <h2 className="font-bold text-lg mb-3">Seller</h2>
          <p className="font-semibold flex items-center gap-1">{listing.farm.name}{listing.farm.verified && <BadgeCheck className="w-5 h-5 text-primary-600" aria-label="Verified farm" />}</p>
          <p className="text-sm text-neutral-600 flex items-center gap-1 mt-1"><Star className="w-4 h-4 fill-accent-400 text-accent-400" aria-hidden /> {listing.farm.rating} rating · <MapPin className="w-4 h-4 text-primary-600" aria-hidden /> {listing.farm.district}</p>
          <p className="mt-2 text-sm text-neutral-600">{listing.farm.about}</p>
          {!listing.farm.verified && <p className="mt-2 text-sm text-amber-700">This farm has not completed verification yet.</p>}
        </section>
      </div>

      <div id="checkout" className="lg:col-span-2 scroll-mt-20">
        <div className="lg:sticky lg:top-24"><CheckoutPanel listing={listing} /></div>
      </div>
      <MobileBuyBar
        price={unitPriceOf(listing)}
        unit={listing.type === "individual" ? "per animal" : `per animal · min ${minOrderOf(listing).toLocaleString("en-US")}`}
        targetId="checkout"
        label={listing.type === "upcoming" ? "Pre-order" : "Order"}
      />
    </div>
  );
}
