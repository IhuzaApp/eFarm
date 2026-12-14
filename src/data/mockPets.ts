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

export const mockPets: Pet[] = [
  {
    id: "1",
    name: "Max",
    breed: "Golden Retriever",
    category: "dogs",
    age: "2 years",
    gender: "Male",
    price: 1200,
    image: "",
    images: [],
    location: "Kigali, Rwanda",
    rating: 4.8,
    reviews: 24,
    isAdoption: false,
    isFeatured: true,
    description:
      "Beautiful Golden Retriever, full of energy and love. Perfect family companion with excellent temperament.",
    seller: { id: "seller-1", name: "Happy Paws Breeder", verified: true, rating: 4.9, location: "Kigali" },
    vaccinations: ["DHPP", "Rabies"],
    microchip: "RW-123456",
    healthStatus: "Excellent",
  },
  {
    id: "2",
    name: "Luna",
    breed: "Siamese Cat",
    category: "cats",
    age: "1 year",
    gender: "Female",
    price: 500,
    image: "",
    images: [],
    location: "Kigali, Rwanda",
    rating: 4.6,
    reviews: 12,
    isAdoption: false,
    isFeatured: true,
    description: "Affectionate Siamese with beautiful blue eyes. Loves interaction and playtime.",
    seller: { id: "seller-2", name: "Feline Friends", verified: true, rating: 4.7, location: "Kigali" },
    vaccinations: ["FVRCP", "Rabies"],
    microchip: "RW-123457",
    healthStatus: "Excellent",
  },
  {
    id: "3",
    name: "Charlie",
    breed: "Labrador Retriever",
    category: "dogs",
    age: "3 years",
    gender: "Male",
    image: "",
    images: [],
    location: "Muhurura, Rwanda",
    rating: 4.5,
    reviews: 8,
    isAdoption: true,
    isFeatured: false,
    description: "Friendly and loyal Labrador looking for a loving home. Gets along great with families.",
    seller: { id: "seller-3", name: "Rwanda Animal Rescue", verified: true, rating: 4.8,     location: "Muhurura" },
    vaccinations: ["DHPP", "Rabies"],
    healthStatus: "Good",
  },
  {
    id: "4",
    name: "Bella",
    breed: "German Shepherd",
    category: "dogs",
    age: "2.5 years",
    gender: "Female",
    price: 1500,
    image: "",
    images: [],
    location: "Kigali, Rwanda",
    rating: 4.9,
    reviews: 31,
    isAdoption: false,
    isFeatured: true,
    description: "Intelligent and protective German Shepherd. Excellent with training and commands.",
    seller: { id: "seller-4", name: "Elite Guard Dogs", verified: true, rating: 4.9, location: "Kigali" },
    vaccinations: ["DHPP", "Rabies", "Leptospirosis"],
    microchip: "RW-123458",
    healthStatus: "Excellent",
  },
  {
    id: "5",
    name: "Mittens",
    breed: "Persian Cat",
    category: "cats",
    age: "4 months",
    gender: "Female",
    price: 800,
    image: "",
    images: [],
    location: "Gitarama, Rwanda",
    rating: 4.7,
    reviews: 15,
    isAdoption: false,
    isFeatured: false,
    description: "Adorable fluffy Persian kitten. Well-socialized and ready for a new family.",
    seller: { id: "seller-5", name: "Purrfect Kittens", verified: true, rating: 4.6, location: "Gitarama" },
    vaccinations: ["FVRCP"],
    healthStatus: "Excellent",
  },
  {
    id: "6",
    name: "Rocky",
    breed: "Boxer",
    category: "dogs",
    age: "1 year",
    gender: "Male",
    image: "",
    images: [],
    location: "Muhurura, Rwanda",
    rating: 4.4,
    reviews: 7,
    isAdoption: true,
    isFeatured: false,
    description: "Energetic Boxer seeking an active family. Loves to play and needs good socialization.",
    seller: { id: "seller-3", name: "Rwanda Animal Rescue", verified: true, rating: 4.8,     location: "Muhurura" },
    vaccinations: ["DHPP"],
    healthStatus: "Good",
  },
  {
    id: "7",
    name: "Whiskers",
    breed: "Maine Coon",
    category: "cats",
    age: "1.5 years",
    gender: "Male",
    price: 1000,
    image: "",
    images: [],
    location: "Kigali, Rwanda",
    rating: 4.8,
    reviews: 20,
    isAdoption: false,
    isFeatured: true,
    description: "Majestic Maine Coon with stunning personality. Gentle giant perfect for families.",
    seller: { id: "seller-6", name: "Majestic Cats", verified: true, rating: 4.9, location: "Kigali" },
    vaccinations: ["FVRCP", "Rabies"],
    microchip: "RW-123459",
    healthStatus: "Excellent",
  },
  {
    id: "8",
    name: "Buddy",
    breed: "Beagle",
    category: "dogs",
    age: "5 months",
    gender: "Male",
    image: "",
    images: [],
    location: "Kigali, Rwanda",
    rating: 4.6,
    reviews: 10,
    isAdoption: true,
    isFeatured: false,
    description: "Curious little Beagle puppy. Full of energy and love. Great with children and other pets.",
    seller: { id: "seller-3", name: "Rwanda Animal Rescue", verified: true, rating: 4.8, location: "Kigali" },
    vaccinations: ["DHPP"],
    healthStatus: "Excellent",
  },
];

export const categories = [
  { id: "dogs", name: "Dogs", emoji: "🐕", count: 342 },
  { id: "cats", name: "Cats", emoji: "🐈", count: 156 },
  { id: "birds", name: "Birds", emoji: "🐦", count: 89 },
  { id: "small-pets", name: "Small Pets", emoji: "🐹", count: 234 },
  { id: "exotic", name: "Exotic", emoji: "🦎", count: 45 },
  { id: "other", name: "Other", emoji: "🐾", count: 67 },
];

export const categoryEmoji = (c: PetCategory) => categories.find((x) => x.id === c)?.emoji ?? "🐾";
