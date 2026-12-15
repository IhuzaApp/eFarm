import { Suspense } from "react";
import { CardGridSkeleton } from "@/components/farm/StateViews";
import SavedPets from "@/components/marketplace/SavedPets";
import type { Pet } from "@/data/mockPets";
import { getMarketItems } from "@/server/dal/market";

async function Saved() {
  const items = await getMarketItems().catch(() => []);
  const pets: Pet[] = items.flatMap((i) => (i.kind === "pet" ? [i.pet] : []));
  return <SavedPets pets={pets} />;
}

export default function FavoritesPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Saved pets</h1>
      <p className="text-neutral-600 mt-1">Pets you&apos;ve saved to come back to.</p>
      <Suspense fallback={<div className="mt-8"><CardGridSkeleton count={4} /></div>}>
        <Saved />
      </Suspense>
    </div>
  );
}
