import { Suspense } from "react";
import Hero from "@/components/homepage/Hero";
import CategoryRail from "@/components/homepage/CategoryRail";
import MarketSection from "@/components/homepage/MarketSection";
import DeliveryStrip from "@/components/homepage/DeliveryStrip";
import Trust from "@/components/homepage/Trust";
import HowItWorks from "@/components/homepage/HowItWorks";
import { CardGridSkeleton, ErrorState } from "@/components/farm/StateViews";
import { animalCategories } from "@/data/categories";
import { byRatingDesc, categoryOf, interleave, locationOf, marketType, type MarketItem } from "@/lib/market";
import { daysUntil } from "@/lib/farm";
import { getMarketItems } from "@/server/dal/market";

async function HomeRows() {
  let marketItems: MarketItem[];
  try {
    marketItems = await getMarketItems();
  } catch {
    return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"><ErrorState title="Listings are unavailable" text="We could not load the marketplace. Try again in a moment." /></div>;
  }

  const categoryItems = animalCategories.map((c) => ({
    id: c.id,
    name: c.name,
    emoji: c.emoji,
    count: marketItems.filter((i) => categoryOf(i) === c.id).length,
  }));

  const pets: MarketItem[] = marketItems.filter((i) => i.kind === "pet");
  const farm: MarketItem[] = marketItems.filter((i) => i.kind === "farm");

  // Rows group listings by purpose or place, never by species, and alternate pets with farm animals.
  const featured = interleave(
    pets.filter((i) => i.kind === "pet" && i.pet.isFeatured).sort(byRatingDesc),
    farm.filter((i) => marketType(i) !== "upcoming").sort(byRatingDesc),
  );

  const nearKigali = interleave(
    pets.filter((i) => locationOf(i).startsWith("Kigali")).sort(byRatingDesc),
    farm
      .filter((i) => i.kind === "farm" && i.listing.delivery.seller.enabled && i.listing.delivery.seller.areas.includes("Kigali"))
      .sort(byRatingDesc),
  );

  const upcoming = marketItems
    .filter((i) => marketType(i) === "upcoming")
    .sort((a, b) => (a.kind === "farm" && a.listing.type === "upcoming" && b.kind === "farm" && b.listing.type === "upcoming" ? daysUntil(a.listing.expectedDate) - daysUntil(b.listing.expectedDate) : 0));

  const adoption = marketItems.filter((i) => marketType(i) === "adoption").sort(byRatingDesc);

  return (
    <>
      <CategoryRail title="Shop by animal" items={categoryItems} />
      <MarketSection title="Featured" subtitle="Popular animals from top-rated sellers" href="/marketplace" items={featured} />
      <MarketSection title="Near you in Kigali" subtitle="Located in or delivered to Kigali. Approximate locations only." href="/marketplace?location=Kigali" items={nearKigali} />
      <MarketSection title="Upcoming hatches & births" subtitle="Pre-order ahead and choose when you want them" href="/marketplace?type=upcoming" items={upcoming} />
      <MarketSection title="Looking for a home" subtitle="Adoption listings from verified shelters" href="/marketplace?type=adoption" items={adoption} />
    </>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Suspense fallback={<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"><CardGridSkeleton /></div>}>
        <HomeRows />
      </Suspense>
      <DeliveryStrip />
      <Trust />
      <HowItWorks />
    </>
  );
}
