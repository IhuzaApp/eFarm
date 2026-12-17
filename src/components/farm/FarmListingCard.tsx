import Link from "next/link";
import { BadgeCheck, ChevronRight, MapPin, Plus, ShieldAlert, Syringe } from "lucide-react";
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
    <article className="group bg-white rounded-3xl p-2.5 sm:p-3 shadow-soft hover:shadow-lift sm:hover:-translate-y-0.5 transition-all duration-300 flex flex-row gap-3 sm:gap-0 sm:flex-col">
      <Link href={`/farm/${listing.id}`} className="block w-28 shrink-0 sm:w-auto" aria-label={`View ${listing.title}`}>
        <div className="relative aspect-square sm:aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-primary-100 to-accent-100">
          <PetImage
            src={listing.images[0]}
            alt={listing.title}
            emoji={farmCategoryEmoji(listing.categoryId)}
            sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute top-2 left-2 sm:top-3 sm:left-3"><ListingTypeBadge type={listing.type} /></div>
          <div className="hidden sm:block absolute bottom-3 left-3"><AvailabilityBadge listing={listing} className="shadow-soft" /></div>
        </div>
      </Link>

      <div className="px-0 sm:px-2 pt-0 sm:pt-4 pb-0 sm:pb-1 flex-1 min-w-0 flex flex-col">
        <h3 className="font-bold text-base sm:text-lg leading-tight truncate sm:whitespace-normal">{listing.title}</h3>
        <p className="text-xs sm:text-sm text-neutral-600 mt-0.5 truncate sm:whitespace-normal">{listing.breed} · {listing.ageText}</p>
        <p className="flex items-center gap-1 text-xs sm:text-sm text-neutral-500 mt-1 sm:mt-2"><MapPin className="w-4 h-4 text-primary-600" aria-hidden /> {listing.farm.district}</p>
        <p className="hidden sm:flex items-center gap-1 text-xs text-neutral-500 mt-1">
          {listing.farm.name}
          {listing.farm.verified && <BadgeCheck className="w-4 h-4 text-primary-600" aria-label="Verified farm" />}
        </p>

        <p className={`hidden sm:flex mt-2 items-center gap-1.5 text-xs font-medium ${health.hasUnverified ? "text-amber-700" : "text-primary-700"}`}>
          {health.total === 0 ? <ShieldAlert className="w-3.5 h-3.5" aria-hidden /> : <Syringe className="w-3.5 h-3.5" aria-hidden />}
          {health.total === 0 ? "No health records yet" : `${health.vaccinations} vaccination${health.vaccinations === 1 ? "" : "s"} · ${health.verified} of ${health.total} records verified`}
        </p>

        <div className="hidden sm:block mt-3">
          {listing.type === "batch" && <StockMeter stock={listing.stock} compact />}
          {listing.type === "upcoming" && <PreorderMeter preordered={listing.preorderedQuantity} expected={listing.expectedQuantity} compact />}
        </div>

        <div className="mt-auto pt-2 sm:pt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-lg sm:text-xl font-bold leading-none whitespace-nowrap">{formatMoney(unitPriceOf(listing))}</p>
            <p className="hidden sm:block text-xs text-neutral-500 mt-1">
              {listing.type === "individual" ? "for this animal" : `per animal · min ${minOrderOf(listing).toLocaleString("en-US")}`}
            </p>
          </div>
          <Link
            href={`/farm/${listing.id}`}
            aria-label={orderable ? `${cta}: ${listing.title}` : `Details: ${listing.title}`}
            className={`inline-flex items-center justify-center rounded-full w-9 h-9 sm:w-auto sm:h-auto sm:px-4 sm:py-2 text-sm font-semibold transition-colors shrink-0 ${orderable ? "bg-accent-500 text-white sm:bg-primary-50 sm:text-primary-700 sm:hover:bg-primary-600 sm:hover:text-white" : "bg-neutral-100 text-neutral-500"}`}
          >
            <span className="sm:hidden">{orderable ? <Plus className="w-5 h-5" aria-hidden /> : <ChevronRight className="w-5 h-5" aria-hidden />}</span>
            <span className="hidden sm:inline">{orderable ? cta : "Details"}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
