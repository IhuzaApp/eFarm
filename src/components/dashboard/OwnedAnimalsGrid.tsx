"use client";

import { PawPrint, ShieldAlert, Syringe } from "lucide-react";
import { StatTile } from "@/components/dashboard/ui";
import OwnedAnimalCard from "@/components/dashboard/OwnedAnimalCard";
import { useOwnedAnimals } from "@/components/dashboard/useOwnedAnimals";
import { EmptyState } from "@/components/farm/StateViews";
import { needsAttention, type OwnedAnimal } from "@/lib/animals";

/** Totals and the card grid for My animals. Animals bought on PetConnect appear here once the seller is paid. */
export default function OwnedAnimalsGrid({ base }: { base: OwnedAnimal[] }) {
  const animals = useOwnedAnimals(base);
  const total = animals.reduce((n, a) => n + a.quantity, 0);
  const attention = animals.filter(needsAttention).length;

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatTile label="Animals" value={total.toLocaleString("en-US")} tint="bg-primary-100" icon={PawPrint} />
        <StatTile label="Profiles & batches" value={animals.length} tint="bg-sky-100" icon={Syringe} />
        <StatTile label="Need attention" value={attention} tint="bg-amber-100" icon={ShieldAlert} hint="Vaccinations due or records unverified" />
      </div>

      {animals.length === 0 ? (
        <EmptyState emoji="🌱" title="No animals yet" text="Animals you buy or adopt on PetConnect will appear here." action={{ href: "/marketplace", label: "Browse animals" }} />
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {animals.map((a) => (
            <li key={a.key}><OwnedAnimalCard animal={a} /></li>
          ))}
        </ul>
      )}
    </>
  );
}
