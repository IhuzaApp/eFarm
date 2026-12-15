"use client";

import Link from "next/link";
import PetCard from "@/components/marketplace/PetCard";
import type { Pet } from "@/data/mockPets";
import { useFavorites } from "@/store/favorites";

/** The pets this visitor has saved. Saved IDs live in the browser, the pets themselves come from the server. */
export default function SavedPets({ pets: all }: { pets: Pet[] }) {
  const ids = useFavorites((s) => s.ids);
  const pets = all.filter((p) => ids.includes(p.id));

  return (
    <>
      {pets.length > 0 ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {pets.map((pet) => (
            <PetCard key={pet.id} pet={pet} />
          ))}
        </div>
      ) : (
        <div className="mt-8 text-center py-16 bg-white rounded-3xl shadow-soft">
          <p className="text-5xl">💚</p>
          <p className="mt-3 text-lg font-semibold">Nothing saved yet</p>
          <p className="text-neutral-600">Tap the heart on any pet to save it here.</p>
          <Link href="/marketplace" className="mt-5 inline-block rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors">
            Browse pets
          </Link>
        </div>
      )}
    </>
  );
}
