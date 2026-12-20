import "server-only";
import { MAX_INDIVIDUAL_YOUNG, describeRecord, safetyNoteSchema, sameName, standardVaccines, type RecordInput } from "@/lib/records";
import { asBackend, asRole } from "@/server/hasura";
import { notifyAccountDecision, notifyAnimalReview } from "@/server/notify";
import { animalCovers, listAnimalMedia } from "@/server/dal/media";
import { actorOf, canBuy, personalActorOf, type Session } from "@/server/session";
import type {
  AccessEntry, AddableRecordType, AnimalFile, AnimalRecord, AnimalStatus, AnimalSummary, AnimalVerification, QuantityReason, RecordSource,
  RecordType, RecordVerification, RegisteredYoung, VaccinationState, VetSummary,
} from "@/types/registry";

/* ---------- Mapping from database rows ---------- */

const statusLabel: Record<string, AnimalStatus> = {
  not_for_sale: "Not for sale", for_sale: "For sale", adoption: "Adoption", upcoming: "Upcoming", reserved: "Reserved", sold: "Sold",
};
const verificationLabel: Record<string, AnimalVerification> = { not_required: "Not required", pending: "Pending", verified: "Verified", rejected: "Rejected" };
const recordTypeLabel: Record<string, RecordType> = {
  registered: "Registered", listed: "Listed", ownership: "Ownership", treatment: "Treatment", vaccination: "Vaccination",
  check_up: "Check-up", weight: "Weight", quantity: "Quantity", note: "Note", medication: "Medication", offspring: "Offspring", procedure: "Procedure",
};
const recordTypeColumn: Record<AddableRecordType, string> = {
  Note: "note", Weight: "weight", Treatment: "treatment", Vaccination: "vaccination", "Check-up": "check_up", Medication: "medication", Offspring: "offspring", Procedure: "procedure",
};
const quantityReasonLabel: Record<string, QuantityReason> = {
  purchased: "Purchased", sold: "Sold", mortality: "Mortality", born_hatched: "Born / hatched", transferred_out: "Transferred out", adjustment: "Adjustment",
};

interface AnimalRow {
  id: string;
  public_id: string;
  name: string;
  breed: string | null;
  kind: "individual" | "group";
  quantity: number;
  status: string;
  identifier_kind: string | null;
  identifier_value: string | null;
  registered_on: string;
  verification_status: string;
  category: { slug: string };
  owner_user: { full_name: string } | null;
  owner_seller: { name: string } | null;
}

interface RecordRow {
  id: string;
  record_type: string;
  record_date: string;
  summary: string;
  vaccine_name: string | null;
  next_due_date: string | null;
  source: RecordSource;
  recorded_by_name: string;
  verification_status: RecordVerification;
}

const animalFields = `
  id public_id name breed kind quantity status identifier_kind identifier_value registered_on verification_status
  category { slug }
  owner_user { full_name }
  owner_seller { name }
`;
const recordFields = "id record_type record_date summary vaccine_name next_due_date source recorded_by_name verification_status";

const ownerOf = (a: AnimalRow) => ({ owner: a.owner_user?.full_name ?? a.owner_seller?.name ?? "Unknown", ownerType: (a.owner_user ? "user" : "seller") as "user" | "seller" });

const toRecord = (r: RecordRow): AnimalRecord => ({
  id: r.id,
  date: r.record_date,
  type: recordTypeLabel[r.record_type] ?? "Note",
  summary: r.summary,
  vaccine: r.vaccine_name ?? undefined,
  by: r.recorded_by_name,
  source: r.source,
  verification: r.verification_status,
  nextDue: r.next_due_date ?? undefined,
});

const isoToday = (): string => new Date().toISOString().slice(0, 10);

/** Overdue if any vaccine is past due, due soon within 30 days, otherwise up to date. Undefined without due dates. */
const vaccinationState = (dueDates: string[]): VaccinationState | undefined => {
  if (dueDates.length === 0) return undefined;
  const today = isoToday();
  const soon = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  if (dueDates.some((d) => d < today)) return "Overdue";
  if (dueDates.some((d) => d <= soon)) return "Due soon";
  return "Up to date";
};

const toSummary = (a: AnimalRow, extra: Partial<AnimalSummary> = {}): AnimalSummary => ({
  id: a.public_id,
  name: a.name,
  categoryId: a.category.slug,
  breed: a.breed ?? "",
  kind: a.kind,
  quantity: a.quantity,
  ...ownerOf(a),
  status: statusLabel[a.status] ?? "Not for sale",
  verification: verificationLabel[a.verification_status] ?? "Not required",
  identifierKind: a.identifier_kind ?? undefined,
  identifierValue: a.identifier_value ?? undefined,
  hasUnverified: false,
  ...extra,
});

/* ---------- Reading ---------- */

/** Which animals a role may open by ID. The database enforces the same rule again. */
const scopeFor = (session: Session, publicId: string): Record<string, unknown> => {
  const base = { public_id: { _eq: publicId } };
  // A seller is also an owner, so their own pets are found the same way a buyer's are.
  if (session.role === "buyer" || session.role === "seller") return { ...base, owner_user_id: { _eq: session.userId } };
  return base;
};

/** One animal's full file. Returns null when it does not exist or this viewer may not see it. */
export const getAnimalFile = async (session: Session, publicId: string): Promise<AnimalFile | null> => {
  // Vets see the health side of the file. Owners and admins also see who looked at it and who owned it before.
  const withLog = session.role !== "vet";
  const ownerOnly = withLog
    ? `animal_ownership_history(order_by: { transferred_at: desc }) { id from_party to_party quantity verified transferred_at }
       animal_access_log(order_by: { accessed_at: desc }, limit: 50) { id accessed_at accessed_by_user { full_name } }`
    : "";
  const data = await asRole<{
    animals: (AnimalRow & {
      safety_flag: string;
      safety_note: string | null;
      safety_flagged_on: string | null;
      safety_flagged_by_name: string | null;
      young_category: { young_registration: string };
      parent_animal: { public_id: string; name: string; kind: "individual" | "group"; quantity: number } | null;
      young: { public_id: string; name: string; kind: "individual" | "group"; quantity: number }[];
      animal_records: RecordRow[];
      animal_quantity_changes: { id: string; changed_on: string; change: number; reason: string; note: string | null }[];
      health_certificates: { id: string; title: string; issued_by: string; issued_on: string; verification_status: RecordVerification }[];
      animal_ownership_history?: { id: string; from_party: string; to_party: string; quantity: number; verified: boolean; transferred_at: string }[];
      animal_access_log?: { id: string; accessed_at: string; accessed_by_user: { full_name: string } | null }[];
    })[];
  }>(
    personalActorOf(session),
    `query($where: animals_bool_exp!) {
      animals(where: $where, limit: 1) {
        ${animalFields}
        safety_flag safety_note safety_flagged_on safety_flagged_by_name
        young_category: category { young_registration }
        parent_animal { public_id name kind quantity }
        young: animals(order_by: [{ registered_on: asc }, { created_at: asc }]) { public_id name kind quantity }
        animal_records(order_by: [{ record_date: desc }, { created_at: desc }]) { ${recordFields} }
        animal_quantity_changes(order_by: [{ changed_on: desc }, { created_at: desc }]) { id changed_on change reason note }
        health_certificates(order_by: { issued_on: desc }) { id title issued_by issued_on verification_status }
        ${ownerOnly}
      }
    }`,
    { where: scopeFor(session, publicId) },
  );
  const a = data.animals[0];
  if (!a) return null;

  const accessLog: AccessEntry[] | null = withLog
    ? (a.animal_access_log ?? []).map((e) => ({ id: e.id, by: e.accessed_by_user?.full_name ?? "A veterinarian", at: e.accessed_at }))
    : null;

  return {
    ...toSummary(a),
    id: a.public_id,
    safety: {
      flagged: a.safety_flag === "dangerous",
      note: a.safety_note ?? undefined,
      on: a.safety_flagged_on ?? undefined,
      by: a.safety_flagged_by_name ?? undefined,
    },
    youngMode: a.young_category.young_registration === "batch" ? "batch" : "individual",
    parent: a.parent_animal ? { id: a.parent_animal.public_id, name: a.parent_animal.name, kind: a.parent_animal.kind, quantity: a.parent_animal.quantity } : undefined,
    young: a.young.map((y) => ({ id: y.public_id, name: y.name, kind: y.kind, quantity: y.quantity })),
    registeredOn: a.registered_on,
    identifier: a.identifier_value ? { kind: a.identifier_kind ?? "ID", value: a.identifier_value } : undefined,
    records: a.animal_records.map(toRecord),
    quantityChanges: a.animal_quantity_changes.map((q) => ({
      id: q.id, date: q.changed_on, change: q.change, reason: quantityReasonLabel[q.reason] ?? "Adjustment", note: q.note ?? undefined,
    })),
    certificates: a.health_certificates.map((c) => ({ id: c.id, title: c.title, issuedBy: c.issued_by, issuedOn: c.issued_on, verification: c.verification_status })),
    ownership: withLog
      ? (a.animal_ownership_history ?? []).map((o) => ({ id: o.id, from: o.from_party, to: o.to_party, quantity: o.quantity, verified: o.verified, at: o.transferred_at }))
      : null,
    accessLog,
    media: await listAnimalMedia(session, a.public_id),
  };
};

/** Adds each animal's first photo to a list of summaries. */
const withCovers = async (animals: AnimalSummary[]): Promise<AnimalSummary[]> => {
  const covers = await animalCovers(animals.map((a) => a.id));
  return animals.map((a) => ({ ...a, photo: covers.get(a.id) }));
};

/** Every animal on the platform, for the admin registry. */
export const listAnimalsForAdmin = async (session: Session): Promise<AnimalSummary[]> => {
  if (session.role !== "admin") return [];
  const data = await asRole<{ animals: (AnimalRow & { registered: { summary: string }[]; unverified: { aggregate: { count: number } } })[] }>(
    actorOf(session),
    `{ animals(order_by: { public_id: asc }) {
        ${animalFields}
        registered: animal_records(where: { record_type: { _eq: "registered" } }, limit: 1) { summary }
        unverified: animal_records_aggregate(where: { verification_status: { _in: ["unverified", "pending"] } }) { aggregate { count } }
    } }`,
  );
  return withCovers(data.animals.map((a) => toSummary(a, {
    note: /Note: (.+)$/.exec(a.registered[0]?.summary ?? "")?.[1],
    hasUnverified: a.unverified.aggregate.count > 0,
  })));
};

/** The signed-in owner's animals. */
export const listOwnedAnimals = async (session: Session): Promise<AnimalSummary[]> => {
  if (!canBuy(session)) return [];
  const data = await asRole<{ animals: (AnimalRow & { due: { next_due_date: string }[]; unverified: { id: string }[] })[] }>(
    personalActorOf(session),
    `query($me: uuid!) { animals(where: { owner_user_id: { _eq: $me } }, order_by: { name: asc }) {
        ${animalFields}
        due: animal_records(where: { record_type: { _eq: "vaccination" }, next_due_date: { _is_null: false } }) { next_due_date }
        unverified: animal_records(where: { verification_status: { _in: ["unverified", "pending"] } }, limit: 1) { id }
    } }`,
    { me: session.userId },
  );
  return withCovers(data.animals.map((a) => toSummary(a, {
    vaccination: a.category.slug === "dogs" || a.category.slug === "cats" ? vaccinationState(a.due.map((d) => d.next_due_date)) : undefined,
    hasUnverified: a.unverified.length > 0,
  })));
};

/** Animals this vet has opened or treated. */
export const listVetPatients = async (session: Session): Promise<AnimalSummary[]> => {
  if (session.role !== "vet") return [];
  const data = await asRole<{ animals: (AnimalRow & { mine: { record_date: string }[] })[] }>(
    actorOf(session),
    `query($me: uuid!) { animals(order_by: { name: asc }) {
        ${animalFields}
        mine: animal_records(where: { recorded_by_user_id: { _eq: $me } }, order_by: { record_date: desc }, limit: 1) { record_date }
    } }`,
    { me: session.userId },
  );
  return withCovers(data.animals.map((a) => toSummary(a, { lastVisit: a.mine[0]?.record_date })));
};

/** Veterinarians with their clinic, licence, patients and lookups. */
export const listVets = async (session: Session): Promise<VetSummary[]> => {
  if (session.role !== "admin") return [];
  const data = await asRole<{
    users: {
      id: string; full_name: string; email: string; status: VetSummary["status"]; created_at: string;
      vet_profile: { clinic: string; licence_number: string; district: string | null } | null;
      treated: { animal: { public_id: string } }[];
      lookups: { aggregate: { count: number } };
    }[];
  }>(
    actorOf(session),
    `{ users(where: { role: { _eq: "veterinarian" } }, order_by: { created_at: asc }) {
        id full_name email status created_at
        vet_profile { clinic licence_number district }
        treated: animal_records(where: { source: { _eq: "vet" } }) { animal { public_id } }
        lookups: animal_access_log_aggregate { aggregate { count } }
    } }`,
  );
  return data.users.map((u) => ({
    id: u.id,
    name: u.full_name,
    email: u.email,
    status: u.status,
    joined: u.created_at.slice(0, 10),
    clinic: u.vet_profile?.clinic,
    licence: u.vet_profile?.licence_number,
    district: u.vet_profile?.district ?? undefined,
    patients: [...new Set(u.treated.map((t) => t.animal.public_id))],
    lookups: u.lookups.aggregate.count,
  }));
};

/** The owner's upcoming appointments, soonest first. */
export interface Appointment {
  id: string;
  title: string;
  animalName: string;
  /** Calendar date (yyyy-mm-dd) and time in Kigali. */
  date: string;
  time: string;
  vet?: string;
}

export const listAppointments = async (session: Session): Promise<Appointment[]> => {
  if (!canBuy(session)) return [];
  // The vet's name is not visible to an owner's database role, so this reads with the server's own access and filters by the signed-in owner.
  const data = await asBackend<{ appointments: { id: string; title: string; scheduled_at: string; animal: { name: string }; vet: { full_name: string } | null }[] }>(
    `query($me: uuid!, $now: timestamptz!) { appointments(where: { owner_id: { _eq: $me }, status: { _eq: "scheduled" }, scheduled_at: { _gte: $now } }, order_by: { scheduled_at: asc }) {
        id title scheduled_at animal { name } vet { full_name }
    } }`,
    { me: session.userId, now: new Date().toISOString() },
  );
  const parts = (iso: string) => {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kigali", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  };
  return data.appointments.map((a) => ({ id: a.id, title: a.title, animalName: a.animal.name, ...parts(a.scheduled_at), vet: a.vet?.full_name }));
};

/** Counts for the admin sidebar: what is waiting on a person. */
export const registryCounts = async (session: Session): Promise<{ animals: number; vets: number }> => {
  if (session.role !== "admin") return { animals: 0, vets: 0 };
  const data = await asRole<{ a: { aggregate: { count: number } }; v: { aggregate: { count: number } } }>(
    actorOf(session),
    `{ a: animals_aggregate(where: { verification_status: { _eq: "pending" }, status: { _eq: "for_sale" } }) { aggregate { count } }
       v: users_aggregate(where: { role: { _eq: "veterinarian" }, status: { _eq: "pending" } }) { aggregate { count } } }`,
  );
  return { animals: data.a.aggregate.count, vets: data.v.aggregate.count };
};

/* ---------- Writing. Each one checks the caller first. ---------- */

export type LookupResult = { ok: true; id: string } | { ok: false; reason: "format" | "not-found" | "not-licensed" };

const ID_PATTERN = /^EF-[A-Z]{3}-\d{4}$/;

/** A licensed vet opens an animal by its ID. Opening it is recorded, and only then can the vet read it. */
export const openAnimalForVet = async (session: Session, rawId: string): Promise<LookupResult> => {
  if (session.role !== "vet") return { ok: false, reason: "not-licensed" };
  const id = rawId.trim().toUpperCase();
  if (!ID_PATTERN.test(id)) return { ok: false, reason: "format" };

  const found = await asBackend<{ animals: { id: string }[]; vet_profiles_by_pk: { user_id: string } | null }>(
    `query($id: String!, $me: uuid!) { animals(where: { public_id: { _eq: $id } }, limit: 1) { id } vet_profiles_by_pk(user_id: $me) { user_id } }`,
    { id, me: session.userId },
  );
  if (!found.vet_profiles_by_pk) return { ok: false, reason: "not-licensed" };
  const animal = found.animals[0];
  if (!animal) return { ok: false, reason: "not-found" };

  await asBackend(
    `mutation($animal: uuid!, $me: uuid!) { insert_animal_access_log_one(object: { animal_id: $animal, accessed_by: $me }) { id } }`,
    { animal: animal.id, me: session.userId },
  );
  return { ok: true, id };
};

export type AddRecordResult =
  | { ok: true; /** The young registered by an offspring record. */ registered?: RegisteredYoung[] }
  | { ok: false; reason: "not-allowed" | "not-found" }
  | { ok: false; reason: "invalid"; message: string };

type OffspringInput = Extract<RecordInput, { type: "Offspring" }>;

/**
 * Registers the young that are alive, for the same owner as the parent. Mammals get an ID each. Chicks, fish and other animals that
 * come in large batches get one batch with one ID. Both are new registrations, so an admin still has to verify them.
 */
const registerYoungAnimals = async (
  session: Session,
  authorName: string,
  parentId: string,
  input: OffspringInput,
): Promise<{ ok: true; young: RegisteredYoung[]; text: string } | { ok: false; reason: "invalid"; message: string }> => {
  const alive = input.born - input.died;
  const found = await asBackend<{
    animals_by_pk: {
      id: string; public_id: string; name: string; category_id: string; breed: string | null;
      owner_user_id: string | null; owner_seller_id: string | null; city: string | null; district: string | null;
      category: { young_registration: string };
    } | null;
  }>(
    `query($id: uuid!) { animals_by_pk(id: $id) { id public_id name category_id breed owner_user_id owner_seller_id city district category { young_registration } } }`,
    { id: parentId },
  );
  const parent = found.animals_by_pk;
  if (!parent) return { ok: false, reason: "invalid", message: "The parent animal could not be found." };

  const batch = parent.category.young_registration === "batch";
  if (!batch && alive > MAX_INDIVIDUAL_YOUNG) {
    return { ok: false, reason: "invalid", message: `That is too many to register one by one (${MAX_INDIVIDUAL_YOUNG} at most). Record the birth without registering.` };
  }

  const byVet = session.role === "vet";
  const names = input.youngNames ?? [];
  const base = {
    category_id: parent.category_id,
    breed: parent.breed,
    owner_user_id: parent.owner_user_id,
    owner_seller_id: parent.owner_seller_id,
    city: parent.city,
    district: parent.district,
    date_of_birth: input.date,
    gender: "unknown",
    status: "not_for_sale",
    parent_animal_id: parent.id,
    verification_status: "not_required",
  };
  const born = `Born to ${parent.name} (${parent.public_id}) on ${input.date}`;
  const registeredRecord = (summary: string) => ({
    record_type: "registered",
    record_date: input.date,
    summary,
    source: byVet ? "vet" : "owner",
    recorded_by_user_id: session.userId,
    recorded_by_name: authorName,
    verification_status: byVet ? "verified" : "unverified",
  });

  const objects = batch
    ? [{
        ...base,
        name: names[0]?.trim() || `Young of ${parent.name} (${input.date})`,
        kind: "group",
        quantity: alive,
        animal_records: { data: [registeredRecord(`${born}. Batch of ${alive}`)] },
        animal_quantity_changes: { data: [{ change: alive, reason: "born_hatched", note: `Born to ${parent.name}`, changed_on: input.date }] },
      }]
    : Array.from({ length: alive }, (_, i) => ({
        ...base,
        name: names[i]?.trim() || `${parent.name} young ${i + 1}`,
        kind: "individual",
        quantity: 1,
        animal_records: { data: [registeredRecord(born)] },
      }));

  const created = await asBackend<{ insert_animals: { returning: { public_id: string; name: string }[] } }>(
    `mutation($o: [animals_insert_input!]!) { insert_animals(objects: $o) { returning { public_id name } } }`,
    { o: objects },
  );
  const young = created.insert_animals.returning.map((y) => ({ id: y.public_id, name: y.name }));
  const ids = young.map((y) => y.id).join(", ");
  return { ok: true, young, text: batch ? `Registered as one batch of ${alive}, ${ids}` : `Registered as ${ids}` };
};

/** Every vaccine name used on the platform, most used first, after the standard ones. Only names leave here, never an animal. */
export const listVaccineNames = async (session: Session): Promise<string[]> => {
  if (session.role !== "vet" && !canBuy(session)) return [];
  const data = await asBackend<{ animal_records: { vaccine_name: string }[] }>(
    `{ animal_records(where: { record_type: { _eq: "vaccination" }, vaccine_name: { _is_null: false } }, limit: 2000) { vaccine_name } }`,
  );
  const counts = new Map<string, { name: string; n: number }>();
  for (const { vaccine_name } of data.animal_records) {
    const key = vaccine_name.trim().replace(/\s+/g, " ").toLowerCase();
    const seen = counts.get(key);
    if (seen) seen.n += 1;
    else counts.set(key, { name: vaccine_name.trim().replace(/\s+/g, " "), n: 1 });
  }
  const used = [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((v) => v.name);
  const extra = standardVaccines.filter((s) => !used.some((u) => sameName(u, s)));
  return [...used, ...extra];
};

/**
 * Adds a record to an animal's file. A licensed vet's entry is saved as verified.
 * An owner's entry is saved as unverified. Everyone else, including admins, can only read.
 */
export const addAnimalRecord = async (session: Session, publicId: string, input: RecordInput): Promise<AddRecordResult> => {
  if (session.role !== "vet" && !canBuy(session)) return { ok: false, reason: "not-allowed" };

  // The scoped read is the permission check: owners only find their own animals and vets only ones they opened.
  const animal = await asRole<{ animals: { id: string }[] }>(
    personalActorOf(session),
    `query($where: animals_bool_exp!) { animals(where: $where, limit: 1) { id } }`,
    { where: scopeFor(session, publicId) },
  );
  if (!animal.animals[0]) return { ok: false, reason: "not-found" };

  const author = await asBackend<{ users_by_pk: { full_name: string; vet_profile: { clinic: string } | null } | null }>(
    `query($me: uuid!) { users_by_pk(id: $me) { full_name vet_profile { clinic } } }`,
    { me: session.userId },
  );
  const name = author.users_by_pk?.full_name ?? session.name;
  if (session.role === "vet" && !author.users_by_pk?.vet_profile) return { ok: false, reason: "not-allowed" };

  const described = describeRecord(input);
  // A vaccine typed in different capitals is saved under the name already in use, so the list stays tidy.
  const vaccine = described.vaccine ? ((await listVaccineNames(session)).find((n) => sameName(n, described.vaccine!)) ?? described.vaccine) : undefined;

  let summary = described.summary;
  let details = described.details;
  let registered: RegisteredYoung[] | undefined;
  if (input.type === "Offspring" && input.registerYoung) {
    const made = await registerYoungAnimals(session, name, animal.animals[0].id, input);
    if (!made.ok) return made;
    registered = made.young;
    summary = `${summary}. ${made.text}`;
    details = { ...details, registered: made.young.map((y) => y.id) };
  }

  await asBackend(
    `mutation($object: animal_records_insert_input!) { insert_animal_records_one(object: $object) { id } }`,
    {
      object: {
        animal_id: animal.animals[0].id,
        record_type: recordTypeColumn[input.type],
        record_date: input.date,
        summary,
        vaccine_name: vaccine ?? null,
        next_due_date: described.nextDue ?? null,
        details: details ?? null,
        vet_clinic: session.role === "vet" ? author.users_by_pk?.vet_profile?.clinic ?? null : null,
        source: session.role === "vet" ? "vet" : "owner",
        recorded_by_user_id: session.userId,
        recorded_by_name: name,
        verification_status: session.role === "vet" ? "verified" : "unverified",
      },
    },
  );
  return { ok: true, registered };
};

/** A vet flags an animal as dangerous, or lifts the flag. Owners and admins cannot. The change is written into the history too. */
export const setSafetyFlag = async (session: Session, publicId: string, flagged: boolean, rawNote: string): Promise<AddRecordResult> => {
  if (session.role !== "vet") return { ok: false, reason: "not-allowed" };

  const note = flagged ? safetyNoteSchema.safeParse(rawNote) : { success: true as const, data: "" };
  if (!note.success) return { ok: false, reason: "invalid", message: note.error.issues[0]?.message ?? "Check the note." };

  const animal = await asRole<{ animals: { id: string; name: string }[] }>(
    actorOf(session),
    `query($where: animals_bool_exp!) { animals(where: $where, limit: 1) { id name } }`,
    { where: scopeFor(session, publicId) },
  );
  const found = animal.animals[0];
  if (!found) return { ok: false, reason: "not-found" };

  const today = new Date().toISOString().slice(0, 10);
  await asBackend(
    `mutation($id: uuid!, $set: animals_set_input!, $record: animal_records_insert_input!) {
      update_animals_by_pk(pk_columns: { id: $id }, _set: $set) { id }
      insert_animal_records_one(object: $record) { id }
    }`,
    {
      id: found.id,
      set: flagged
        ? { safety_flag: "dangerous", safety_note: note.data, safety_flagged_on: today, safety_flagged_by_name: session.name }
        : { safety_flag: "none", safety_note: null, safety_flagged_on: null, safety_flagged_by_name: null },
      record: {
        animal_id: found.id,
        record_type: "note",
        record_date: today,
        summary: flagged ? `Flagged as dangerous: ${note.data}` : "Dangerous flag removed",
        source: "vet",
        recorded_by_user_id: session.userId,
        recorded_by_name: session.name,
        verification_status: "verified",
      },
    },
  );
  return { ok: true };
};

const audit = (session: Session, action: string, target: string, area: string) =>
  asBackend(
    `mutation($o: audit_log_insert_input!) { insert_audit_log_one(object: $o) { id } }`,
    { o: { actor_user_id: session.userId, actor_name: session.name, action, target, area } },
  );

/** What setting an animal's verification can say back to the admin. */
export type VerificationOutcome = { ok: true } | { ok: false; message: string };

const ageText = (dob: string | null): string | null => {
  if (!dob) return null;
  const months = Math.max(0, Math.floor((Date.now() - new Date(dob).getTime()) / (30.44 * 86_400_000)));
  return months < 24 ? `${months} month${months === 1 ? "" : "s"}` : `${Math.floor(months / 12)} years`;
};

/**
 * An admin verifies, rejects or reopens an animal that is offered for sale. Animals that are not for sale need no check.
 * Verifying a seller's animal puts it in the marketplace as a listing (the seller must be verified first). Rejecting or reopening takes it off.
 */
export const setAnimalVerification = async (session: Session, publicId: string, status: "pending" | "verified" | "rejected"): Promise<VerificationOutcome> => {
  if (session.role !== "admin") return { ok: false, message: "Only an admin can do this." };
  const found = await asBackend<{
    animals: {
      id: string; public_id: string; name: string; breed: string | null; kind: string; quantity: number; gender: string | null; date_of_birth: string | null;
      status: string; asking_price: number | null; category_id: string; city: string | null; district: string | null;
      owner_seller_id: string | null; owner_seller: { verification_status: string; city: string | null } | null;
      listings: { id: string; status: string }[];
    }[];
  }>(
    `query($id: String!) { animals(where: { public_id: { _eq: $id } }, limit: 1) {
        id public_id name breed kind quantity gender date_of_birth status asking_price category_id city district owner_seller_id
        owner_seller { verification_status city }
        listings(order_by: { created_at: desc }) { id status }
    } }`,
    { id: publicId },
  );
  const animal = found.animals[0];
  if (!animal) return { ok: false, message: "That animal could not be found." };
  if (animal.status === "not_for_sale") return { ok: false, message: "This animal is not for sale, so it needs no check." };
  const sellerOwned = !!animal.owner_seller_id;
  if (status === "verified" && sellerOwned && animal.owner_seller?.verification_status !== "verified") {
    return { ok: false, message: "Verify the seller first. Their animals go live only after the seller is verified." };
  }
  if (status === "verified" && sellerOwned && !animal.asking_price) return { ok: false, message: "This animal has no price. Ask the seller to offer it again with a price." };

  await asBackend(
    `mutation($id: uuid!, $status: String!) { update_animals_by_pk(pk_columns: { id: $id }, _set: { verification_status: $status }) { id } }`,
    { id: animal.id, status },
  );

  if (sellerOwned) {
    const existing = animal.listings.find((l) => l.status !== "sold");
    if (status === "verified") {
      if (existing) {
        await asBackend(`mutation($id: uuid!) { update_listings_by_pk(pk_columns: { id: $id }, _set: { status: "active" }) { id } }`, { id: existing.id });
      } else {
        const place = animal.city ?? animal.owner_seller?.city ?? null;
        await asBackend(
          `mutation($o: listings_insert_input!) { insert_listings_one(object: $o) { id } }`,
          {
            o: {
              seller_id: animal.owner_seller_id,
              animal_id: animal.id,
              category_id: animal.category_id,
              title: animal.name,
              breed: animal.breed,
              description: `${animal.name}${animal.breed ? `, ${animal.breed}` : ""}. Registered on eFarm with the permanent ID ${animal.public_id}.`,
              age_text: ageText(animal.date_of_birth),
              gender: animal.gender,
              purpose: "sale",
              listing_type: animal.kind === "group" ? "batch" : "individual",
              unit_price: animal.asking_price,
              min_order: 1,
              stock_available: animal.quantity,
              health_status: "good",
              city: place,
              district: animal.district,
              location: place,
              status: "active",
              listing_delivery_options: { data: [{ method: "pickup", enabled: true, fee: 0, areas: "{}", lead_time_days: 0 }] },
            },
          },
        );
      }
    } else if (existing) {
      // A rejected animal leaves the marketplace. A reopened one goes back to waiting.
      await asBackend(
        `mutation($id: uuid!, $status: String!) { update_listings_by_pk(pk_columns: { id: $id }, _set: { status: $status }) { id } }`,
        { id: existing.id, status: status === "rejected" ? "removed" : "pending_review" },
      );
    }
  }

  const action = { verified: "Verified animal for sale", rejected: "Rejected animal for sale", pending: "Reopened animal for sale" }[status];
  await audit(session, action, `${publicId}, ${animal.name}`, "Animals");
  if (status === "verified" || status === "rejected") notifyAnimalReview(publicId, status);
  return { ok: true };
};

/** An admin approves, rejects, suspends or reinstates a veterinarian. */
export const setVetStatus = async (session: Session, userId: string, status: "active" | "pending" | "suspended" | "rejected"): Promise<boolean> => {
  if (session.role !== "admin") return false;
  const result = await asBackend<{ update_users: { returning: { full_name: string }[] } }>(
    `mutation($id: uuid!, $status: String!) { update_users(where: { id: { _eq: $id }, role: { _eq: "veterinarian" } }, _set: { status: $status }) { returning { full_name } } }`,
    { id: userId, status },
  );
  const vet = result.update_users.returning[0];
  if (!vet) return false;
  const action = { active: "Approved veterinarian", rejected: "Rejected veterinarian", suspended: "Suspended veterinarian", pending: "Reopened veterinarian application" }[status];
  await audit(session, action, vet.full_name, "Veterinarians");
  if (status === "active" || status === "rejected") notifyAccountDecision(userId, "vet", status === "active");
  return true;
};
