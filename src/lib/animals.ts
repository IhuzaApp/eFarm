import { ownedPets, type VaccinationStatus } from "@/data/dashboard";
import { farmHoldings } from "@/data/farm";
import { animalCategoryEmoji } from "@/data/categories";
import { registryIdFor, type RegistryAnimal } from "@/data/registry";
import { healthSummary, holdingQuantity } from "@/lib/farm";

/** Anything the signed-in owner keeps records for: a pet profile or a farm animal or batch. */
export interface OwnedAnimal {
  key: string;
  href: string;
  /** Permanent registry ID used to trace the animal. */
  registryId?: string;
  name: string;
  subtitle: string;
  emoji: string;
  tint: string;
  /** Number of animals this entry covers. 1 for a single pet or animal. */
  quantity: number;
  status: { type: "vaccination"; value: VaccinationStatus } | { type: "records"; verified: boolean };
}

const farmTints = ["bg-sky-100", "bg-amber-100", "bg-lime-100", "bg-rose-100"];

export const getOwnedAnimals = (): OwnedAnimal[] => {
  const pets: OwnedAnimal[] = ownedPets.map((p) => ({
    key: `pet-${p.id}`,
    href: `/dashboard/my-pets/${p.id}`,
    registryId: registryIdFor("owned-pet", p.id),
    name: p.name,
    subtitle: `${p.breed} · ${p.age}`,
    emoji: p.emoji,
    tint: p.tint,
    quantity: 1,
    status: { type: "vaccination", value: p.vaccinationStatus },
  }));

  const holdings: OwnedAnimal[] = farmHoldings.map((h, i) => ({
    key: `farm-${h.id}`,
    href: `/dashboard/my-farm/${h.id}`,
    registryId: registryIdFor("holding", h.id),
    name: h.name,
    subtitle: `${h.breed} · ${h.kind === "batch" ? "Batch" : "Tag"} ${h.health.identification.value}`,
    emoji: animalCategoryEmoji(h.categoryId),
    tint: farmTints[i % farmTints.length],
    quantity: holdingQuantity(h),
    status: { type: "records", verified: !healthSummary(h.health).hasUnverified },
  }));

  return [...pets, ...holdings].sort((a, b) => a.name.localeCompare(b.name));
};

/** An animal bought on PetConnect that now belongs to the owner, once the payment for it is released. */
export const purchasedToOwned = (a: RegistryAnimal): OwnedAnimal => ({
  key: `bought-${a.id}`,
  href: `/dashboard/my-animals/${a.id}`,
  registryId: a.id,
  name: a.name,
  subtitle: `${a.breed} · ${a.identifier ? `${a.identifier.kind} ${a.identifier.value}` : "Purchased"}`,
  emoji: animalCategoryEmoji(a.categoryId),
  tint: "bg-rose-100",
  quantity: a.quantity,
  status: { type: "records", verified: true },
});

export const needsAttention = (a: OwnedAnimal): boolean =>
  a.status.type === "vaccination" ? a.status.value !== "Up to date" : !a.status.verified;
