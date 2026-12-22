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
    <article className={cn("group relative bg-white rounded-3xl p-2.5 sm:p-3 shadow-soft hover:shadow-lift sm:hover:-translate-y-0.5 transition-all duration-300 flex flex-row gap-3 sm:gap-0 sm:flex-col", pet.sold && "opacity-80")}>
      <Link href={`/pets/${pet.id}`} className="block w-28 shrink-0 sm:w-auto" aria-label={`View ${pet.name}`}>
        <div className="relative aspect-square sm:aspect-[4/3] rounded-2xl overflow-hidden bg-gradient-to-br from-primary-100 to-accent-100">
          <PetImage
            src={pet.image}
            alt={`${pet.name}, ${pet.breed}`}
            emoji={categoryEmoji(pet.category)}
            sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex gap-1.5">
            <span className={cn("rounded-full px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-semibold", pet.sold ? "bg-neutral-800 text-white" : pet.isAdoption ? "bg-accent-500 text-white" : "bg-white/95 text-primary-700")}>
              {pet.sold ? (pet.isAdoption ? "Adopted" : "Sold") : pet.isAdoption ? "Adoption" : "For sale"}
            </span>
            {pet.isFeatured && (
              <span className="hidden sm:inline rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-neutral-800">★ Featured</span>
            )}
          </div>
        </div>
      </Link>

      <button
        type="button"
        onClick={() => toggle(pet.id)}
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${pet.name} from saved` : `Save ${pet.name}`}
        className="absolute top-3 right-3 sm:top-6 sm:right-6 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 shadow-soft flex items-center justify-center hover:scale-110 transition-transform"
      >
        <Heart className={cn("w-5 h-5", isFavorite ? "fill-accent-500 text-accent-500" : "text-neutral-500")} />
      </button>

      <div className="px-0 sm:px-2 pt-0 sm:pt-4 pb-0 sm:pb-1 flex-1 min-w-0 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-base sm:text-lg leading-tight pr-9 sm:pr-0 truncate sm:whitespace-normal">{pet.name}</h3>
          <span className="hidden sm:flex items-center gap-1 text-sm font-semibold shrink-0">
            <Star className="w-4 h-4 fill-accent-400 text-accent-400" />
            {pet.rating}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-neutral-600 mt-0.5 truncate sm:whitespace-normal pr-8 sm:pr-0">
          {[pet.breed, pet.age, pet.gender].filter(Boolean).join(" · ")}
        </p>
        <p className="flex items-center gap-1 text-xs sm:text-sm text-neutral-500 mt-1 sm:mt-2">
          <MapPin className="w-4 h-4 text-primary-600" />
          {pet.location}
        </p>
        <p className="hidden sm:flex items-center gap-1 text-xs text-neutral-500 mt-1">
          {pet.seller.name}
          {pet.seller.verified && <BadgeCheck className="w-4 h-4 text-primary-600" aria-label="Verified seller" />}
        </p>

        <div className="mt-auto pt-2 sm:pt-4 flex items-center justify-between">
          <span className="text-lg sm:text-xl font-bold text-neutral-900">
            {pet.sold ? <span className="text-neutral-500">{pet.isAdoption ? "Adopted" : "Sold"}</span> : pet.isAdoption ? "Adopt" : formatMoney(pet.price ?? 0)}
          </span>
          <Link
            href={`/pets/${pet.id}`}
            aria-label={`Request ${pet.name}`} className="inline-flex items-center justify-center gap-1 rounded-full bg-accent-500 text-white w-9 h-9 sm:w-auto sm:h-auto sm:bg-primary-50 sm:text-primary-700 sm:pl-3 sm:pr-4 sm:py-2 text-sm font-semibold sm:hover:bg-primary-600 sm:hover:text-white transition-colors"
          >
            <Plus className="w-5 h-5 sm:w-4 sm:h-4" /> <span className="hidden sm:inline">Request</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
