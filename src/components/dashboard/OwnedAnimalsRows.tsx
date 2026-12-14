"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import OwnedAnimalCard from "@/components/dashboard/OwnedAnimalCard";
import { useOwnedAnimals } from "@/components/dashboard/useOwnedAnimals";
import type { OwnedAnimal } from "@/lib/animals";

/** The "My animals" list on the dashboard overview. */
export default function OwnedAnimalsRows({ base }: { base: OwnedAnimal[] }) {
  const animals = useOwnedAnimals(base);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {animals.map((a) => (
          <OwnedAnimalCard key={a.key} animal={a} variant="row" />
        ))}
      </div>
      <Link href="/dashboard/my-animals" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline">View all animals <ChevronRight className="w-4 h-4" /></Link>
    </>
  );
}
