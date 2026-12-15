import { Suspense } from "react";
import MarketplaceContent from "@/components/marketplace/MarketplaceContent";
import { CardGridSkeleton, ErrorState } from "@/components/farm/StateViews";
import { getMarketItems } from "@/server/dal/market";
import type { MarketItem } from "@/lib/market";

async function Listings() {
  let items: MarketItem[];
  try {
    items = await getMarketItems();
  } catch {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ErrorState title="Listings are unavailable" text="We could not load the marketplace. Try again in a moment." />
      </div>
    );
  }
  return <MarketplaceContent items={items} />;
}

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="h-48 rounded-[2rem] bg-neutral-100 animate-pulse mb-8" />
          <CardGridSkeleton />
        </div>
      }
    >
      <Listings />
    </Suspense>
  );
}
