export type PetCategory = "dogs" | "cats" | "birds" | "small-pets" | "exotic" | "other";

export interface Pet {
  id: string;
  name: string;
  breed: string;
  category: PetCategory;
  age: string;
  gender: "Male" | "Female";
  price?: number;
  /**
   * Photo paths. Add files to /public/pets and reference them here, for example
   * "/pets/max-1.jpg". Leave empty to show the animal placeholder.
   */
  image: string;
  images: string[];
  location: string;
  rating: number;
  reviews: number;
  isAdoption: boolean;
  /** Sold, or adopted. It is still shown, but cannot be requested. */
  sold?: boolean;
  isFeatured: boolean;
  description: string;
  seller: {
    id: string;
    name: string;
    verified: boolean;
    rating: number;
    location: string;
  };
  vaccinations: string[];
  microchip?: string;
  healthStatus: "Excellent" | "Good" | "Fair";
}

export const categories = [
  { id: "dogs", name: "Dogs", emoji: "🐕", count: 342 },
  { id: "cats", name: "Cats", emoji: "🐈", count: 156 },
  { id: "small-pets", name: "Small Pets", emoji: "🐹", count: 234 },
  { id: "exotic", name: "Exotic", emoji: "🦎", count: 45 },
  { id: "other", name: "Other", emoji: "🐾", count: 67 },
];

export const categoryEmoji = (c: PetCategory) => categories.find((x) => x.id === c)?.emoji ?? "🐾";
