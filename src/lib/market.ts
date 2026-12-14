import { farmListings } from "@/data/farm";
import { mockPets, type Pet } from "@/data/mockPets";
import type { AnimalCategoryId } from "@/data/categories";
import { daysUntil, unitPriceOf } from "@/lib/farm";
import type { FarmListing } from "@/types/farm";

/**
 * The marketplace treats a pet and a farm listing as the same thing: a listing of an animal.
 * Each item still links to its own detail page, which keeps its own checkout flow.
 */
export type MarketItem =
  | { kind: "pet"; id: string; pet: Pet }
  | { kind: "farm"; id: string; listing: FarmListing };

/** How the animal is offered. Pets and single farm animals are both "sale". */
export type MarketType = "sale" | "adoption" | "batch" | "upcoming";

export const marketItems: MarketItem[] = [
  ...mockPets.map((pet): MarketItem => ({ kind: "pet", id: pet.id, pet })),
  ...farmListings.map((listing): MarketItem => ({ kind: "farm", id: listing.id, listing })),
];

export const itemKey = (i: MarketItem): string => `${i.kind}-${i.id}`;

export const marketType = (i: MarketItem): MarketType => {
  if (i.kind === "pet") return i.pet.isAdoption ? "adoption" : "sale";
  return i.listing.type === "individual" ? "sale" : i.listing.type;
};

export const categoryOf = (i: MarketItem): AnimalCategoryId => (i.kind === "pet" ? i.pet.category : i.listing.categoryId);
export const breedOf = (i: MarketItem): string => (i.kind === "pet" ? i.pet.breed : i.listing.breed);
export const locationOf = (i: MarketItem): string => (i.kind === "pet" ? i.pet.location : i.listing.farm.district);
export const ratingOf = (i: MarketItem): number => (i.kind === "pet" ? i.pet.rating : i.listing.farm.rating);
export const verifiedOf = (i: MarketItem): boolean => (i.kind === "pet" ? i.pet.seller.verified : i.listing.farm.verified);

/** Price per animal, or undefined for adoption listings. */
export const priceOf = (i: MarketItem): number | undefined => {
  if (i.kind === "pet") return i.pet.isAdoption ? undefined : i.pet.price;
  return unitPriceOf(i.listing);
};

export const searchTextOf = (i: MarketItem): string =>
  i.kind === "pet"
    ? `${i.pet.name} ${i.pet.breed} ${i.pet.seller.name}`
    : `${i.listing.title} ${i.listing.breed} ${i.listing.farm.name}`;

/** Days until the animals exist. 0 for anything that is available now. */
export const availabilityRank = (i: MarketItem): number =>
  i.kind === "farm" && i.listing.type === "upcoming" ? daysUntil(i.listing.expectedDate) : 0;

/** Alternates items from two lists so neither kind clusters together. */
export const interleave = <T,>(a: T[], b: T[]): T[] => {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < a.length) out.push(a[i]);
    if (i < b.length) out.push(b[i]);
  }
  return out;
};

export const byRatingDesc = (a: MarketItem, b: MarketItem): number => ratingOf(b) - ratingOf(a);

/** Query-string values used by older links, mapped to the unified types. */
export const parseMarketType = (value: string | null): MarketType | "all" => {
  switch (value) {
    case "purchase":
    case "sale":
    case "individual":
      return "sale";
    case "adoption":
    case "batch":
    case "upcoming":
      return value;
    default:
      return "all";
  }
};
