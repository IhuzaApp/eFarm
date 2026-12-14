"use client";

import { registryAnimals } from "@/data/registry";
import { purchasedToOwned, type OwnedAnimal } from "@/lib/animals";
import { DEMO_OWNER, effectiveAnimal, type ReleaseMap } from "@/lib/registry";
import { useAdminStore } from "@/store/admin";

/** The owner's animals, plus anything bought on PetConnect whose payment has been released to the seller. */
export function useOwnedAnimals(base: OwnedAnimal[]): OwnedAnimal[] {
  const escrow = useAdminStore((s) => s.escrow);
  const releases: ReleaseMap = Object.fromEntries(Object.entries(escrow).map(([id, o]) => [id, o ? { at: o.at, by: o.by } : undefined]));

  const bought = registryAnimals
    .filter((a) => a.source.type === "purchase")
    .map((a) => effectiveAnimal(a, releases))
    .filter((a) => a.owner === DEMO_OWNER)
    .map(purchasedToOwned);

  return [...base, ...bought].sort((a, b) => a.name.localeCompare(b.name));
}
