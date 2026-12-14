"use client";

import Link from "next/link";
import PetCard from "@/components/marketplace/PetCard";
import { mockPets } from "@/data/mockPets";
import { useFavorites } from "@/store/favorites";

export default function FavoritesPage() {
  const ids = useFavorites((s) => s.ids);
  const pets = mockPets.filter((p) => ids.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Saved pets</h1>
      <p className="text-neutral-600 mt-1">Pets you&apos;ve saved to come back to.</p>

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
    </div>
  );
}
