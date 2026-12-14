import { escrowRecords } from "@/data/escrow";
import type { RecordKind, RegistryAnimal, RegistryEvent } from "@/data/registry";

/** The people the demo signs in as. Real identities come from authentication. */
export const DEMO_OWNER = "John Smith";
export const DEMO_SELLER = "Green Valley Farm";
export const DEMO_VET = { name: "Dr. Uwase", clinic: "Musanze Veterinary Clinic", licence: "RW-VET-1042" };

/** Release details kept per order by the platform store. */
export type ReleaseMap = Record<string, { at: string; by: string } | undefined>;

/**
 * The animal as it is right now. When a payment held for an order is released,
 * the animal moves to the buyer, and the transfer is added to its history.
 */
export const effectiveAnimal = (animal: RegistryAnimal, releases: ReleaseMap): RegistryAnimal => {
  const sale = escrowRecords.find((e) => e.transfer?.animalId === animal.id);
  if (!sale?.transfer) return animal;

  const release = releases[sale.orderId];
  const alreadyReleased = sale.status === "Released";
  if (!release && !alreadyReleased) return animal;

  const date = (release?.at ?? sale.releasedAt ?? "").slice(0, 10) || animal.registeredOn;
  const transferEvent: RegistryEvent = {
    id: `transfer-${sale.orderId}`,
    date,
    type: "Ownership",
    summary: `Ownership transferred from ${animal.owner} to ${sale.transfer.newOwner} (order ${sale.orderId}, payment released)`,
    by: "PetConnect",
    source: "system",
    verified: true,
  };
  return { ...animal, owner: sale.transfer.newOwner, status: "Not for sale", events: [...animal.events, transferEvent] };
};

/** All records for an animal, newest first. */
export const timelineFor = (animal: RegistryAnimal, added: RegistryEvent[] = []): RegistryEvent[] =>
  [...animal.events, ...added].sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));

export const recordKinds: RecordKind[] = ["Note", "Weight", "Treatment", "Vaccination", "Check-up"];

export const sourceLabel = (e: RegistryEvent): string => {
  switch (e.source) {
    case "vet":
      return e.verified ? `Entered by ${e.by}, licensed vet` : `Reported by ${e.by}`;
    case "owner":
      return `Added by ${e.by}`;
    case "seller":
      return `Seller record by ${e.by}`;
    default:
      return e.by;
  }
};
