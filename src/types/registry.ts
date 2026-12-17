import type { MediaItem } from "@/lib/media";

export type RecordType = "Registered" | "Listed" | "Ownership" | "Treatment" | "Vaccination" | "Check-up" | "Weight" | "Quantity" | "Note" | "Medication" | "Offspring" | "Procedure";
export type RecordSource = "owner" | "vet" | "seller" | "system";
export type RecordVerification = "unverified" | "pending" | "verified" | "rejected";
export type AnimalStatus = "Not for sale" | "For sale" | "Adoption" | "Upcoming" | "Reserved" | "Sold";
export type AnimalVerification = "Not required" | "Pending" | "Verified" | "Rejected";
export type VaccinationState = "Up to date" | "Due soon" | "Overdue";

/** The kinds of record an owner or vet can add by hand. */
export const addableRecordTypes = ["Note", "Weight", "Treatment", "Vaccination", "Check-up", "Medication", "Offspring", "Procedure"] as const;
export type AddableRecordType = (typeof addableRecordTypes)[number];

export interface AnimalRecord {
  id: string;
  date: string;
  type: RecordType;
  summary: string;
  /** The vaccine's name, for vaccination records. */
  vaccine?: string;
  by: string;
  source: RecordSource;
  verification: RecordVerification;
  nextDue?: string;
}

export type QuantityReason = "Purchased" | "Sold" | "Mortality" | "Born / hatched" | "Transferred out" | "Adjustment";

export interface QuantityChange {
  id: string;
  date: string;
  change: number;
  reason: QuantityReason;
  note?: string;
}

export interface OwnershipEntry {
  id: string;
  from: string;
  to: string;
  quantity: number;
  verified: boolean;
  at: string;
}

export interface Certificate {
  id: string;
  title: string;
  issuedBy: string;
  issuedOn: string;
  verification: RecordVerification;
}

export interface AccessEntry {
  id: string;
  by: string;
  at: string;
}

/** A vet's warning that an animal has been dangerous, for example after attacking a person. */
export interface SafetyFlag {
  flagged: boolean;
  note?: string;
  on?: string;
  by?: string;
}

/** How an animal's young are registered: one ID each (mammals), or one ID for the whole batch (chicks, fish). */
export type YoungRegistration = "individual" | "batch";

/** A new animal or batch created from an offspring record. */
export interface RegisteredYoung {
  id: string;
  name: string;
}

/** A parent or a child in the registry, shown as a link between files. */
export interface FamilyLink {
  id: string;
  name: string;
  kind: "individual" | "group";
  quantity: number;
}

/** An animal's complete file, as the server decides the viewer may see it. */
export interface AnimalFile {
  /** The permanent, readable ID such as EF-DOG-0201. */
  id: string;
  safety: SafetyFlag;
  /** Whether this kind of animal's young are registered one by one or as a batch. */
  youngMode: YoungRegistration;
  /** The animal this one was born to, when it is in the registry and this viewer may see it. */
  parent?: FamilyLink;
  /** Young registered from this animal's offspring records. */
  young: FamilyLink[];
  name: string;
  categoryId: string;
  breed: string;
  kind: "individual" | "group";
  quantity: number;
  owner: string;
  ownerType: "user" | "seller";
  status: AnimalStatus;
  identifier?: { kind: string; value: string };
  registeredOn: string;
  verification: AnimalVerification;
  records: AnimalRecord[];
  quantityChanges: QuantityChange[];
  certificates: Certificate[];
  /** Past owners and transfers. Only owners and admins receive it. */
  ownership: OwnershipEntry[] | null;
  /** Who has opened this file. Only owners and admins receive it. */
  accessLog: AccessEntry[] | null;
  /** Photos and documents this viewer may see. */
  media: MediaItem[];
}

/** A row in a list of animals. */
export interface AnimalSummary {
  id: string;
  name: string;
  categoryId: string;
  breed: string;
  kind: "individual" | "group";
  quantity: number;
  owner: string;
  ownerType: "user" | "seller";
  status: AnimalStatus;
  verification: AnimalVerification;
  identifierKind?: string;
  identifierValue?: string;
  /** Note left with a registration, such as why it needs a closer look. */
  note?: string;
  /** Vaccination state for pets with a next due date. */
  vaccination?: VaccinationState;
  /** True when any record on the file has not been verified by a vet. */
  hasUnverified: boolean;
  /** A vet's own most recent visit, for the patient list. */
  lastVisit?: string;
  /** The animal's first photo, when it has one. Without it the animal's emoji is shown. */
  photo?: string;
}

export interface VetSummary {
  id: string;
  name: string;
  email: string;
  status: "active" | "pending" | "suspended" | "rejected";
  joined: string;
  clinic?: string;
  licence?: string;
  district?: string;
  patients: string[];
  lookups: number;
}
