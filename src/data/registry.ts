import { adminAnimalRegistrations, type RegistrationStatus } from "@/data/admin";
import type { AnimalCategoryId } from "@/data/categories";
import { ownedPets } from "@/data/dashboard";
import { farmHoldings, farmListings } from "@/data/farm";
import { mockPets } from "@/data/mockPets";
import { holdingQuantity, stockTotal } from "@/lib/farm";

/**
 * The animal registry. Every pet, animal or group of animals on the platform has one record
 * with a permanent ID, whether it is for sale, owned, or only registered. The ID is how owners,
 * vets and admins trace an animal and everything that has happened to it.
 */
export type RegistryStatus = "Not for sale" | "For sale" | "Adoption" | "Upcoming" | "Reserved" | "Sold";
export type RecordKind = "Registered" | "Listed" | "Ownership" | "Treatment" | "Vaccination" | "Check-up" | "Weight" | "Quantity" | "Note";
export type RecordSource = "owner" | "vet" | "seller" | "system";
export type SourceType = "listing-pet" | "listing-farm" | "owned-pet" | "holding" | "registration" | "purchase";

export interface RegistryEvent {
  id: string;
  date: string;
  type: RecordKind;
  summary: string;
  by: string;
  source: RecordSource;
  /** True when a licensed vet or the platform confirmed it. */
  verified: boolean;
}

export interface RegistryAnimal {
  /** Permanent ID such as PC-DOG-0201. */
  id: string;
  name: string;
  categoryId: AnimalCategoryId;
  breed: string;
  kind: "individual" | "group";
  quantity: number;
  owner: string;
  status: RegistryStatus;
  identifier?: { kind: string; value: string };
  registeredOn: string;
  verification: RegistrationStatus;
  source: { type: SourceType; ref: string };
  events: RegistryEvent[];
}

const prefixes: Record<AnimalCategoryId, string> = {
  dogs: "DOG", cats: "CAT", birds: "BRD", "small-pets": "SML", exotic: "EXO", chickens: "CHK", goats: "GOT",
  cows: "COW", sheep: "SHP", pigs: "PIG", ducks: "DCK", fish: "FSH", other: "OTH",
};

const makeId = (category: AnimalCategoryId, n: number): string => `PC-${prefixes[category]}-${String(n).padStart(4, "0")}`;

let seq = 0;
const ev = (date: string, type: RecordKind, summary: string, by: string, source: RecordSource, verified = false): RegistryEvent => ({
  id: `e${++seq}`, date, type, summary, by, source, verified,
});

const listingPets: RegistryAnimal[] = mockPets.map((p) => ({
  id: makeId(p.category, Number(p.id)),
  name: p.name,
  categoryId: p.category,
  breed: p.breed,
  kind: "individual",
  quantity: 1,
  owner: p.seller.name,
  status: p.isAdoption ? "Adoption" : "For sale",
  identifier: p.microchip ? { kind: "Microchip", value: p.microchip } : undefined,
  registeredOn: "2026-11-15",
  verification: "Verified",
  source: { type: "listing-pet", ref: p.id },
  events: [
    ev("2026-11-15", "Registered", `Registered by ${p.seller.name}`, p.seller.name, "seller"),
    ev("2026-11-18", "Listed", p.isAdoption ? "Listed for adoption" : "Listed for sale", p.seller.name, "seller"),
    ...p.vaccinations.map((v) => ev("2026-10-20", "Vaccination", `${v} (seller record)`, p.seller.name, "seller")),
  ],
}));

const listingFarm: RegistryAnimal[] = farmListings.map((l) => ({
  id: makeId(l.categoryId, 100 + Number(l.id.slice(1))),
  name: l.title,
  categoryId: l.categoryId,
  breed: l.breed,
  kind: l.type === "individual" ? "individual" : "group",
  quantity: l.type === "batch" ? stockTotal(l.stock) : l.type === "upcoming" ? l.expectedQuantity : 1,
  owner: l.farm.name,
  status: l.type === "upcoming" ? "Upcoming" : l.type === "individual" && l.sold ? "Sold" : "For sale",
  identifier: { kind: l.health.identification.kind === "batch" ? "Batch ID" : "Ear tag", value: l.health.identification.value },
  registeredOn: l.listedOn,
  verification: "Verified",
  source: { type: "listing-farm", ref: l.id },
  events: [
    ev(l.listedOn, "Registered", `Registered by ${l.farm.name}`, l.farm.name, "seller"),
    ev(l.listedOn, "Listed", `Listed as ${l.type === "individual" ? "an individual animal" : l.type === "batch" ? "a batch" : "an upcoming hatch or birth"}`, l.farm.name, "seller"),
    ...l.health.vaccinations.map((v) => ev(v.date, "Vaccination", `${v.vaccine} (${v.scope === "batch" ? "whole batch" : "this animal"})`, v.vet.name, "vet", v.status === "verified")),
    ...l.health.treatments.map((t) => ev(t.date, "Treatment", `${t.treatment}: ${t.reason}`, t.vet?.name ?? l.farm.name, t.vet ? "vet" : "seller", Boolean(t.vet))),
    ...l.health.certificates.map((c) => ev(c.issuedOn, "Check-up", c.title, c.issuedBy, "vet", c.status === "verified")),
  ],
}));

const petOwnerEvents: Record<string, RegistryEvent[]> = {
  max: [
    ev("2024-05-10", "Registered", "Registered by John Smith", "John Smith", "owner", true),
    ev("2024-05-10", "Ownership", "Ownership transferred from Happy Paws Breeder", "PetConnect", "system", true),
    ev("2025-09-04", "Treatment", "Skin irritation: mild seasonal allergy, medicated shampoo prescribed", "Dr. Uwase", "vet", true),
    ev("2026-01-20", "Vaccination", "Rabies", "Dr. Uwase", "vet", true),
    ev("2026-01-20", "Vaccination", "DHPP booster", "Dr. Uwase", "vet", true),
    ev("2026-01-20", "Check-up", "Annual check-up: healthy weight (29 kg), coat and teeth in good condition", "Dr. Uwase", "vet", true),
  ],
  luna: [
    ev("2025-11-02", "Registered", "Registered by John Smith", "John Smith", "owner", true),
    ev("2025-11-02", "Ownership", "Ownership transferred from Feline Friends", "PetConnect", "system", true),
    ev("2025-12-28", "Vaccination", "FVRCP booster", "Dr. Mugisha", "vet", true),
    ev("2025-12-28", "Vaccination", "Rabies", "Dr. Mugisha", "vet", true),
  ],
};

const petMicrochips: Record<string, string> = { max: "RW-100201", luna: "RW-100202" };

const ownedPetAnimals: RegistryAnimal[] = ownedPets.map((p, i) => {
  const category: AnimalCategoryId = p.animal === "Cat" ? "cats" : "dogs";
  return {
    id: makeId(category, 201 + i),
    name: p.name,
    categoryId: category,
    breed: p.breed,
    kind: "individual",
    quantity: 1,
    owner: "John Smith",
    status: "Not for sale",
    identifier: { kind: "Microchip", value: petMicrochips[p.id] ?? "Registered" },
    registeredOn: p.id === "max" ? "2024-05-10" : "2025-11-02",
    verification: "Verified",
    source: { type: "owned-pet", ref: p.id },
    events: petOwnerEvents[p.id] ?? [],
  };
});

const holdingAnimals: RegistryAnimal[] = farmHoldings.map((h, i) => ({
  id: makeId(h.categoryId, 301 + i),
  name: h.name,
  categoryId: h.categoryId,
  breed: h.breed,
  kind: h.kind === "batch" ? "group" : "individual",
  quantity: holdingQuantity(h),
  owner: "John Smith",
  status: "Not for sale",
  identifier: { kind: h.health.identification.kind === "batch" ? "Batch ID" : "Ear tag", value: h.health.identification.value },
  registeredOn: h.acquiredOn,
  verification: "Verified",
  source: { type: "holding", ref: h.id },
  events: [
    ev(h.acquiredOn, "Registered", `Registered by John Smith on ${h.farmName}`, "John Smith", "owner", true),
    ...h.quantityHistory.map((c) => ev(c.date, "Quantity", `${c.reason}: ${c.change > 0 ? "+" : ""}${c.change}${c.note ? ` (${c.note})` : ""}`, c.reason === "Purchased" ? "PetConnect" : "John Smith", c.reason === "Purchased" ? "system" : "owner", c.reason === "Purchased")),
    ...h.health.vaccinations.map((v) => ev(v.date, "Vaccination", `${v.vaccine} (${v.scope === "batch" ? "whole batch" : "this animal"})`, v.vet.name, "vet", v.status === "verified")),
    ...h.health.treatments.map((t) => ev(t.date, "Treatment", `${t.treatment}: ${t.reason}`, t.vet?.name ?? "John Smith", t.vet ? "vet" : "owner", Boolean(t.vet))),
    ...h.health.certificates.map((c) => ev(c.issuedOn, "Check-up", c.title, c.issuedBy, "vet", c.status === "verified")),
  ],
}));

/** The animals from order FO-3029. They belong to the seller until the buyer's code releases the payment. */
const purchasedPiglets: RegistryAnimal = {
  id: "PC-PIG-0304",
  name: "Large White weaner piglets",
  categoryId: "pigs",
  breed: "Large White",
  kind: "group",
  quantity: 2,
  owner: "Green Valley Farm",
  status: "Reserved",
  identifier: { kind: "Batch ID", value: "GV-PG-2026-10A" },
  registeredOn: "2026-10-12",
  verification: "Verified",
  source: { type: "purchase", ref: "FO-3029" },
  events: [
    ev("2026-10-12", "Treatment", "Iron injection: standard piglet care", "Dr. Uwase", "vet", true),
    ev("2026-11-15", "Vaccination", "Swine erysipelas (whole batch)", "Dr. Uwase", "vet", true),
    ev("2026-12-12", "Listed", "Reserved for John Smith (order FO-3029). Payment is held until the confirmation code is entered.", "Green Valley Farm", "seller"),
  ],
};

const registrationAnimals: RegistryAnimal[] = adminAnimalRegistrations.map((r, i) => ({
  id: makeId(r.categoryId, 401 + i),
  name: r.name,
  categoryId: r.categoryId,
  breed: r.breed,
  kind: r.quantity > 1 ? "group" : "individual",
  quantity: r.quantity,
  owner: r.owner,
  status: "Not for sale",
  identifier: { kind: r.identifierKind, value: r.identifier },
  registeredOn: r.submitted,
  verification: r.status,
  source: { type: "registration", ref: r.id },
  events: [ev(r.submitted, "Registered", `Registered by ${r.owner}${r.note ? `. Note: ${r.note}` : ""}`, r.owner, "owner")],
}));

export const registryAnimals: RegistryAnimal[] = [
  ...ownedPetAnimals,
  ...holdingAnimals,
  purchasedPiglets,
  ...registrationAnimals,
  ...listingPets,
  ...listingFarm,
];

export const getRegistryAnimal = (id: string): RegistryAnimal | undefined => {
  const wanted = id.trim().toUpperCase();
  return registryAnimals.find((a) => a.id === wanted);
};

/** The registry ID for a listing, owned pet, holding or registration. */
export const registryIdFor = (type: SourceType, ref: string): string | undefined =>
  registryAnimals.find((a) => a.source.type === type && a.source.ref === ref)?.id;

/** Matches the registry ID format, for example PC-DOG-0201. */
export const REGISTRY_ID_PATTERN = /^PC-[A-Z]{3}-\d{4}$/;
