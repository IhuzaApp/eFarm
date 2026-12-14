import Link from "next/link";
import { BadgeCheck, MapPin, ShieldAlert, Syringe } from "lucide-react";
import PetImage from "@/components/marketplace/PetImage";
import { AvailabilityBadge, ListingTypeBadge } from "@/components/farm/badges";
import { PreorderMeter, StockMeter } from "@/components/farm/StockMeter";
import { farmCategoryEmoji } from "@/data/farmCategories";
import { healthSummary, isOrderable, minOrderOf, unitPriceOf } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import type { FarmListing } from "@/types/farm";

export default function FarmListingCard({ listing }: { listing: FarmListing }) {
  const health = healthSummary(listing.health);
  const orderable = isOrderable(listing);
  const cta = listing.type === "upcoming" ? "Pre-order" : "View & order";

  return (
    <article className="group bg-white rounded-3xl p-3 shadow-soft hover:shadow-lift hover:-translate-y-0.5 transition-all duration-300 flex flex-col">
      <Link href={`/farm/${listing.id}`} className="block" aria-label={`View ${listing.title}`}>
        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-primary-100 to-accent-100">
          <PetImage
            src={listing.images[0]}
            alt={listing.title}
            emoji={farmCategoryEmoji(listing.categoryId)}
            sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute top-3 left-3"><ListingTypeBadge type={listing.type} /></div>
          <div className="absolute bottom-3 left-3"><AvailabilityBadge listing={listing} className="shadow-soft" /></div>
        </div>
      </Link>

      <div className="px-2 pt-4 pb-1 flex-1 flex flex-col">
        <h3 className="font-bold text-lg leading-tight">{listing.title}</h3>
        <p className="text-sm text-neutral-600 mt-0.5">{listing.breed} · {listing.ageText}</p>
        <p className="flex items-center gap-1 text-sm text-neutral-500 mt-2"><MapPin className="w-4 h-4 text-primary-600" aria-hidden /> {listing.farm.district}</p>
        <p className="flex items-center gap-1 text-xs text-neutral-500 mt-1">
          {listing.farm.name}
          {listing.farm.verified && <BadgeCheck className="w-4 h-4 text-primary-600" aria-label="Verified farm" />}
        </p>

        <p className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${health.hasUnverified ? "text-amber-700" : "text-primary-700"}`}>
          {health.total === 0 ? <ShieldAlert className="w-3.5 h-3.5" aria-hidden /> : <Syringe className="w-3.5 h-3.5" aria-hidden />}
          {health.total === 0 ? "No health records yet" : `${health.vaccinations} vaccination${health.vaccinations === 1 ? "" : "s"} · ${health.verified} of ${health.total} records verified`}
        </p>

        <div className="mt-3">
          {listing.type === "batch" && <StockMeter stock={listing.stock} compact />}
          {listing.type === "upcoming" && <PreorderMeter preordered={listing.preorderedQuantity} expected={listing.expectedQuantity} compact />}
        </div>

        <div className="mt-auto pt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xl font-bold leading-none">{formatMoney(unitPriceOf(listing))}</p>
            <p className="text-xs text-neutral-500 mt-1">
              {listing.type === "individual" ? "for this animal" : `per animal · min ${minOrderOf(listing).toLocaleString("en-US")}`}
            </p>
          </div>
          <Link
            href={`/farm/${listing.id}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${orderable ? "bg-primary-50 text-primary-700 hover:bg-primary-600 hover:text-white" : "bg-neutral-100 text-neutral-500"}`}
          >
            {orderable ? cta : "Details"}
          </Link>
        </div>
      </div>
    </article>
  );
}
