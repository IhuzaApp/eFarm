import { animalCategoryEmoji, getAnimalCategory } from "@/data/categories";
import type { AnimalSummary, VaccinationState } from "@/types/registry";

/** Anything the signed-in owner keeps records for: a pet profile or a farm animal or batch. */
export interface OwnedAnimal {
  key: string;
  href: string;
  /** Permanent registry ID used to trace the animal. */
  registryId: string;
  name: string;
  subtitle: string;
  emoji: string;
  /** The animal's first photo. Without it the emoji is shown. */
  photo?: string;
  tint: string;
  /** Number of animals this entry covers. 1 for a single pet or animal. */
  quantity: number;
  status: { type: "vaccination"; value: VaccinationState } | { type: "records"; verified: boolean };
}

const farmTints = ["bg-sky-100", "bg-amber-100", "bg-lime-100", "bg-rose-100"];

const tintFor = (a: AnimalSummary): string => {
  if (a.categoryId === "dogs") return "bg-primary-100";
  if (a.categoryId === "cats") return "bg-accent-100";
  const sum = [...a.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  return farmTints[sum % farmTints.length];
};

export const toOwnedAnimal = (a: AnimalSummary): OwnedAnimal => ({
  key: a.id,
  href: `/dashboard/my-animals/${a.id}`,
  registryId: a.id,
  name: a.name,
  subtitle: [a.breed || getAnimalCategory(a.categoryId)?.name, a.identifierValue && `${a.identifierKind ?? "ID"} ${a.identifierValue}`].filter(Boolean).join(" · "),
  emoji: animalCategoryEmoji(a.categoryId),
  photo: a.photo,
  tint: tintFor(a),
  quantity: a.quantity,
  status: a.vaccination ? { type: "vaccination", value: a.vaccination } : { type: "records", verified: !a.hasUnverified },
});

export const needsAttention = (a: OwnedAnimal): boolean =>
  a.status.type === "vaccination" ? a.status.value !== "Up to date" : !a.status.verified;
