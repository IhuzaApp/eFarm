import { Suspense } from "react";
import Hero from "@/components/homepage/Hero";
import CategoryRail from "@/components/homepage/CategoryRail";
import MarketSection from "@/components/homepage/MarketSection";
import DeliveryStrip from "@/components/homepage/DeliveryStrip";
import Trust from "@/components/homepage/Trust";
import HowItWorks from "@/components/homepage/HowItWorks";
import { CardGridSkeleton, ErrorState } from "@/components/farm/StateViews";
import { animalCategories } from "@/data/categories";
import { byNewest, categoryOf, locationOf, marketType, type MarketItem } from "@/lib/market";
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

  // Rows are newest first, so what was added last is what people see first.
  const featured = marketItems.filter((i) => marketType(i) !== "upcoming").sort(byNewest);

  const nearKigali = marketItems
    .filter((i) => (i.kind === "pet" ? locationOf(i).startsWith("Kigali") : i.listing.delivery.seller.enabled && i.listing.delivery.seller.areas.includes("Kigali")))
    .sort(byNewest);

  const upcoming = marketItems.filter((i) => marketType(i) === "upcoming").sort(byNewest);

  const adoption = marketItems.filter((i) => marketType(i) === "adoption").sort(byNewest);

  return (
    <>
      <CategoryRail title="Shop by animal" items={categoryItems} />
      <MarketSection title="Just added" subtitle="The newest animals on eFarm" href="/marketplace" items={featured} />
      <div className="hidden sm:contents"><MarketSection title="Near you in Kigali" subtitle="Located in or delivered to Kigali. Approximate locations only." href="/marketplace?location=Kigali" items={nearKigali} /></div>
      <MarketSection title="Upcoming hatches & births" subtitle="Pre-order ahead and choose when you want them" href="/marketplace?type=upcoming" items={upcoming} />
      <div className="hidden sm:contents"><MarketSection title="Looking for a home" subtitle="Adoption listings from verified shelters" href="/marketplace?type=adoption" items={adoption} /></div>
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
      <div className="hidden sm:block"><DeliveryStrip /></div>
      <div className="hidden sm:block"><Trust /></div>
      <div className="hidden sm:block"><HowItWorks /></div>
    </>
  );
}
