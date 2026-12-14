/**
 * Farm animal categories. The platform is config-driven: to support a new category,
 * add an entry here. `FarmCategoryId` and every filter/menu are derived from this list.
 */
export interface FarmCategoryConfig {
  id: string;
  name: string;
  emoji: string;
  breeds: readonly string[];
}

export const farmCategories = [
  { id: "chickens", name: "Chickens & chicks", emoji: "🐔", breeds: ["Cobb 500 (broiler)", "Isa Brown (layer)", "Kuroiler", "Indigenous"] },
  { id: "goats", name: "Goats", emoji: "🐐", breeds: ["Saanen", "Boer", "Toggenburg", "Small East African"] },
  { id: "cows", name: "Cows", emoji: "🐄", breeds: ["Friesian", "Jersey", "Ankole", "Guernsey"] },
  { id: "sheep", name: "Sheep", emoji: "🐑", breeds: ["Dorper", "Merino", "Red Maasai"] },
  { id: "pigs", name: "Pigs", emoji: "🐖", breeds: ["Large White", "Landrace", "Duroc"] },
  { id: "ducks", name: "Ducks", emoji: "🦆", breeds: ["Pekin", "Muscovy", "Khaki Campbell"] },
  { id: "fish", name: "Fish", emoji: "🐟", breeds: ["Nile tilapia", "African catfish"] },
  { id: "other", name: "Other livestock", emoji: "🐇", breeds: ["Rabbit", "Turkey", "Guinea fowl"] },
] as const satisfies readonly FarmCategoryConfig[];

export type FarmCategoryId = (typeof farmCategories)[number]["id"];

export const getFarmCategory = (id: string): FarmCategoryConfig | undefined =>
  farmCategories.find((c) => c.id === id);

export const farmCategoryEmoji = (id: string): string => getFarmCategory(id)?.emoji ?? "🐾";
