import { Suspense } from "react";
import MarketplaceContent from "@/components/marketplace/MarketplaceContent";
import { CardGridSkeleton } from "@/components/farm/StateViews";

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
      <MarketplaceContent />
    </Suspense>
  );
}
