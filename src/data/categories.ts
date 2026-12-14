import { farmCategories, type FarmCategoryId } from "@/data/farmCategories";
import type { PetCategory } from "@/data/mockPets";

/** One list of animal categories for the whole platform. Pets and farm animals share it. */
export type AnimalCategoryId = PetCategory | FarmCategoryId;

export interface AnimalCategory {
  id: AnimalCategoryId;
  name: string;
  emoji: string;
  breeds: readonly string[];
}

const petCategories: AnimalCategory[] = [
  { id: "dogs", name: "Dogs", emoji: "🐕", breeds: ["Golden Retriever", "Labrador Retriever", "German Shepherd", "Boxer", "Beagle"] },
  { id: "cats", name: "Cats", emoji: "🐈", breeds: ["Siamese Cat", "Persian Cat", "Maine Coon"] },
  { id: "birds", name: "Birds", emoji: "🐦", breeds: ["Parrot", "Canary", "Budgerigar"] },
  { id: "small-pets", name: "Small pets", emoji: "🐹", breeds: ["Hamster", "Guinea pig", "Rabbit"] },
  { id: "exotic", name: "Exotic", emoji: "🦎", breeds: ["Bearded dragon", "Corn snake"] },
];

// "other" exists for both pets and farm animals, so it appears once, at the end.
export const animalCategories: AnimalCategory[] = [
  ...petCategories,
  ...farmCategories.map((c) => ({ id: c.id, name: c.id === "other" ? "Other animals" : c.name, emoji: c.emoji, breeds: c.breeds })),
];

export const getAnimalCategory = (id: string): AnimalCategory | undefined => animalCategories.find((c) => c.id === id);

export const animalCategoryEmoji = (id: string): string => getAnimalCategory(id)?.emoji ?? "🐾";
