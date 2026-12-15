"use client";

import Link from "next/link";
import { BadgeCheck, Heart, MapPin, Plus, Star } from "lucide-react";
import PetImage from "@/components/marketplace/PetImage";
import { categoryEmoji, type Pet } from "@/data/mockPets";
import { useFavorites } from "@/store/favorites";
import { cn, formatMoney } from "@/lib/utils";

export default function PetCard({ pet }: { pet: Pet }) {
  const isFavorite = useFavorites((s) => s.ids.includes(pet.id));
  const toggle = useFavorites((s) => s.toggle);

  return (
    <article className="group relative bg-white rounded-3xl p-3 shadow-soft hover:shadow-lift hover:-translate-y-0.5 transition-all duration-300 flex flex-col">
      <Link href={`/pets/${pet.id}`} className="block" aria-label={`View ${pet.name}`}>
        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-primary-100 to-accent-100">
          <PetImage
            src={pet.image}
            alt={`${pet.name}, ${pet.breed}`}
            emoji={categoryEmoji(pet.category)}
            sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute top-3 left-3 flex gap-1.5">
            <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", pet.isAdoption ? "bg-accent-500 text-white" : "bg-white/95 text-primary-700")}>
              {pet.isAdoption ? "Adoption" : "For sale"}
            </span>
            {pet.isFeatured && (
              <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-neutral-800">★ Featured</span>
            )}
          </div>
        </div>
      </Link>

      <button
        type="button"
        onClick={() => toggle(pet.id)}
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${pet.name} from saved` : `Save ${pet.name}`}
        className="absolute top-6 right-6 w-9 h-9 rounded-full bg-white/95 shadow-soft flex items-center justify-center hover:scale-110 transition-transform"
      >
        <Heart className={cn("w-5 h-5", isFavorite ? "fill-accent-500 text-accent-500" : "text-neutral-500")} />
      </button>

      <div className="px-2 pt-4 pb-1 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-lg leading-tight">{pet.name}</h3>
          <span className="flex items-center gap-1 text-sm font-semibold shrink-0">
            <Star className="w-4 h-4 fill-accent-400 text-accent-400" />
            {pet.rating}
          </span>
        </div>
        <p className="text-sm text-neutral-600 mt-0.5">
          {pet.breed} · {pet.age} · {pet.gender}
        </p>
        <p className="flex items-center gap-1 text-sm text-neutral-500 mt-2">
          <MapPin className="w-4 h-4 text-primary-600" />
          {pet.location}
        </p>
        <p className="flex items-center gap-1 text-xs text-neutral-500 mt-1">
          {pet.seller.name}
          {pet.seller.verified && <BadgeCheck className="w-4 h-4 text-primary-600" aria-label="Verified seller" />}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between">
          <span className="text-xl font-bold text-neutral-900">
            {pet.isAdoption ? "Adopt" : formatMoney(pet.price ?? 0)}
          </span>
          <Link
            href={`/pets/${pet.id}`}
            className="inline-flex items-center gap-1 rounded-full bg-primary-50 text-primary-700 pl-3 pr-4 py-2 text-sm font-semibold hover:bg-primary-600 hover:text-white transition-colors"
          >
            <Plus className="w-4 h-4" /> Request
          </Link>
        </div>
      </div>
    </article>
  );
}
