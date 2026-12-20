import "server-only";
import { codeMatches, decryptCode } from "@/server/crypto";
import { MAX_CODE_ATTEMPTS, formatCode, normalizeCode } from "@/lib/escrow";
import { HasuraError, asBackend, asRole, publicActor } from "@/server/hasura";
import { notifyBookingDecision, notifyEarning } from "@/server/notify";
import { refundForTarget } from "@/server/dal/payments";
import { getSettings } from "@/server/dal/settings";
import { openAnimalForVet, type LookupResult } from "@/server/dal/registry";
import { actorOf, type Session } from "@/server/session";
import {
  MAX_VISIT_HOURS, bookingSchema, profileSchema, serviceSchema, slotProblem, specialtyKeys, startInstant,
  type Booking, type BookingInput, type BookingResult, type BookingStatus, type OwnVetProfile, type PaymentStatus, type SpecialtyKey, type VetListing, type VetWallet,
} from "@/lib/vets";
import type { CodeResult } from "@/types/orders";

/**
 * Veterinary bookings. A customer pays the visit fee, which is held. They get a confirmation code, and after the
 * visit the vet asks for it. Only then does the fee move to the vet's wallet. Every function checks who is asking.
 */

const asKeys = (value: string[] | string | null): SpecialtyKey[] => {
  const list = Array.isArray(value) ? value : (value ?? "").replace(/[{}"]/g, "").split(",");
  return list.filter((k): k is SpecialtyKey => (specialtyKeys as string[]).includes(k));
};

/* ---------- The public directory ---------- */

interface VetRow {
  id: string;
  full_name: string;
  city: string | null;
  vet_profile: { clinic: string; district: string | null; about: string | null; specialties: string[] | string | null } | null;
  vet_services: { id: string; name: string; description: string | null; fee: string | number; duration_minutes: number }[];
}

const vetFields = `
  id full_name city
  vet_profile { clinic district about specialties }
  vet_services(where: { active: { _eq: true } }, order_by: { fee: asc }) { id name description fee duration_minutes }
`;

const toListing = (u: VetRow): VetListing => ({
  id: u.id,
  name: u.full_name,
  clinic: u.vet_profile?.clinic ?? "Independent practice",
  district: u.vet_profile?.district ?? undefined,
  city: u.city ?? undefined,
  about: u.vet_profile?.about ?? undefined,
  specialties: asKeys(u.vet_profile?.specialties ?? null),
  services: u.vet_services.map((s) => ({ id: s.id, name: s.name, description: s.description ?? undefined, fee: Number(s.fee), durationMinutes: s.duration_minutes })),
});

/** Approved vets who have listed a service, optionally only those who treat one kind of animal. A vet with nothing to book is not shown. */
export const listVetListings = async (specialty?: string): Promise<VetListing[]> => {
  const data = await asRole<{ users: VetRow[] }>(
    publicActor,
    `{ users(where: { role: { _eq: "veterinarian" } }, order_by: { full_name: asc }) { ${vetFields} } }`,
  );
  const all = data.users.map(toListing).filter((v) => v.services.length > 0);
  return specialty && (specialtyKeys as string[]).includes(specialty) ? all.filter((v) => v.specialties.includes(specialty as SpecialtyKey)) : all;
};

export const getVetListing = async (id: string): Promise<VetListing | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const data = await asRole<{ users: VetRow[] }>(
    publicActor,
    `query($id: uuid!) { users(where: { id: { _eq: $id }, role: { _eq: "veterinarian" } }, limit: 1) { ${vetFields} } }`,
    { id },
  );
  return data.users[0] ? toListing(data.users[0]) : null;
};

/* ---------- Mapping bookings ---------- */

interface BookingRow {
  booking_number: string;
  status: BookingStatus;
  payment_status: PaymentStatus;
  service_name: string;
  fee: string | number;
  scheduled_start: string;
  duration_minutes: number;
  animal_type: string;
  animals_count: number;
  animal_public_id: string | null;
  location: string;
  contact_phone: string;
  details: string | null;
  urgency: "routine" | "urgent";
  failed_attempts: number;
  created_at: string;
  vet?: { full_name: string; vet_profile: { clinic: string } | null } | null;
  customer?: { full_name: string } | null;
}

const bookingFields = `
  booking_number status payment_status service_name fee scheduled_start duration_minutes animal_type animals_count animal_public_id
  location contact_phone details urgency failed_attempts created_at
`;

const toBooking = (b: BookingRow): Booking => ({
  number: b.booking_number,
  status: b.status,
  payment: b.payment_status,
  service: b.service_name,
  fee: Number(b.fee),
  start: b.scheduled_start,
  durationMinutes: b.duration_minutes,
  animalType: b.animal_type,
  animalsCount: b.animals_count,
  animalId: b.animal_public_id ?? undefined,
  location: b.location,
  phone: b.contact_phone,
  details: b.details ?? undefined,
  urgent: b.urgency === "urgent",
  failedAttempts: b.failed_attempts,
  createdAt: b.created_at,
  counterpart: b.vet?.full_name ?? b.customer?.full_name ?? "Unavailable",
  clinic: b.vet?.vet_profile?.clinic,
});

const isCustomer = (session: Session): boolean => session.role === "buyer" || session.role === "seller";

/* ---------- The customer's side ---------- */

export const createBooking = async (session: Session, raw: BookingInput): Promise<BookingResult> => {
  if (!isCustomer(session)) return { ok: false, error: "Sign in with a buyer or seller account to book a vet." };
  const parsed = bookingSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the booking details." };
  const input = parsed.data;

  const settings = await getSettings();
  const problem = slotProblem(input.date, input.time, settings.bookingMinLeadHours);
  if (problem) return { ok: false, error: problem };

  const found = await asBackend<{
    vet_services_by_pk: { id: string; name: string; fee: string | number; active: boolean; vet_id: string; vet: { status: string; role: string } } | null;
    animals?: { id: string; public_id: string }[];
    open: { aggregate: { count: number } };
  }>(
    `query($service: uuid!, $animalWhere: animals_bool_exp!, $me: uuid!, $hasAnimal: Boolean!) {
      vet_services_by_pk(id: $service) { id name fee active vet_id vet { status role } }
      animals(where: $animalWhere, limit: 1) @include(if: $hasAnimal) { id public_id }
      open: vet_bookings_aggregate(where: { customer_id: { _eq: $me }, status: { _eq: "awaiting_payment" } }) { aggregate { count } }
    }`,
    {
      service: input.serviceId,
      me: session.userId,
      hasAnimal: input.animalId !== "",
      animalWhere:
        session.role === "buyer"
          ? { public_id: { _eq: input.animalId }, owner_user_id: { _eq: session.userId } }
          : { public_id: { _eq: input.animalId }, _or: [{ owner_user_id: { _eq: session.userId } }, { owner_seller: { user_id: { _eq: session.userId } } }] },
    },
  );

  const service = found.vet_services_by_pk;
  if (!service || !service.active || service.vet_id !== input.vetId || service.vet.role !== "veterinarian" || service.vet.status !== "active") {
    return { ok: false, error: "That service is no longer available." };
  }
  if (found.open.aggregate.count >= 5) return { ok: false, error: "You have 5 bookings waiting for payment. Pay or cancel one first." };
  const animal = found.animals?.[0];
  if (input.animalId && !animal) return { ok: false, error: "That animal ID is not registered to your account." };

  const start = startInstant(input.date, input.time);
  const end = new Date(start.getTime() + input.hours * 3_600_000);
  const clashes = await asBackend<{ vet_bookings: { scheduled_start: string; duration_minutes: number }[] }>(
    `query($vet: uuid!, $from: timestamptz!, $to: timestamptz!) {
      vet_bookings(where: { vet_id: { _eq: $vet }, status: { _eq: "confirmed" }, scheduled_start: { _gte: $from, _lt: $to } }) { scheduled_start duration_minutes }
    }`,
    { vet: input.vetId, from: new Date(start.getTime() - MAX_VISIT_HOURS * 3_600_000).toISOString(), to: end.toISOString() },
  );
  const overlaps = clashes.vet_bookings.some((c) => {
    const s = Date.parse(c.scheduled_start);
    return s < end.getTime() && s + c.duration_minutes * 60_000 > start.getTime();
  });
  if (overlaps) return { ok: false, error: "The vet already has a confirmed visit in that time. Pick another time." };

  const created = await asBackend<{ insert_vet_bookings_one: { booking_number: string } }>(
    `mutation($o: vet_bookings_insert_input!) { insert_vet_bookings_one(object: $o) { booking_number } }`,
    {
      o: {
        vet_id: input.vetId,
        customer_id: session.userId,
        service_id: service.id,
        service_name: service.name,
        fee: Number(service.fee),
        scheduled_start: start.toISOString(),
        duration_minutes: input.hours * 60,
        animal_id: animal?.id ?? null,
        animal_public_id: animal?.public_id ?? null,
        animal_type: input.animalType,
        animals_count: input.animalsCount,
        location: input.location,
        contact_phone: input.phone,
        details: input.details || null,
        urgency: input.urgent ? "urgent" : "routine",
      },
    },
  );
  return { ok: true, number: created.insert_vet_bookings_one.booking_number };
};

export const listMyBookings = async (session: Session): Promise<Booking[]> => {
  if (!isCustomer(session)) return [];
  const data = await asRole<{ vet_bookings: BookingRow[] }>(
    actorOf(session),
    `{ vet_bookings(order_by: { scheduled_start: desc }, limit: 100) { ${bookingFields} vet { full_name vet_profile { clinic } } } }`,
  );
  return data.vet_bookings.map(toBooking);
};

interface SecretBooking {
  id: string;
  status: BookingStatus;
  payment_status: PaymentStatus;
  failed_attempts: number;
  code_hash: string | null;
  code_ciphertext: string | null;
}

/** One booking with its secret columns, only if it belongs to the scope. */
const findSecret = async (number: string, scope: Record<string, unknown>): Promise<SecretBooking | undefined> => {
  const data = await asBackend<{ vet_bookings: SecretBooking[] }>(
    `query($where: vet_bookings_bool_exp!) { vet_bookings(where: $where, limit: 1) { id status payment_status failed_attempts code_hash code_ciphertext } }`,
    { where: { booking_number: { _eq: number }, ...scope } },
  );
  return data.vet_bookings[0];
};

export type PayResult = "held" | "not-available" | "not-actionable";

export type RevealResult = { ok: true; code: string } | { ok: false };

/** The customer looks up their code. It is handed out only while the fee is held. */
export const revealBookingCode = async (session: Session, number: string): Promise<RevealResult> => {
  if (!isCustomer(session)) return { ok: false };
  const booking = await findSecret(number, { customer_id: { _eq: session.userId } });
  if (!booking || booking.payment_status !== "held" || !booking.code_ciphertext) return { ok: false };
  return { ok: true, code: formatCode(decryptCode(booking.code_ciphertext)) };
};

/* ---------- The vet's side ---------- */

export const listVetBookings = async (session: Session): Promise<Booking[]> => {
  if (session.role !== "vet") return [];
  const data = await asRole<{ vet_bookings: BookingRow[] }>(
    actorOf(session),
    `{ vet_bookings(where: { status: { _neq: "awaiting_payment" } }, order_by: { scheduled_start: asc }, limit: 200) { ${bookingFields} customer { full_name } } }`,
  );
  return data.vet_bookings.map(toBooking);
};

export type DecideBookingResult = "confirmed" | "declined" | "slot-taken" | "not-actionable";

export const decideBooking = async (session: Session, number: string, decision: "confirm" | "decline"): Promise<DecideBookingResult> => {
  if (session.role !== "vet") return "not-actionable";
  const booking = await findSecret(number, { vet_id: { _eq: session.userId } });
  if (!booking) return "not-actionable";
  try {
    await asBackend(
      `mutation($id: uuid!, $vet: uuid!, $d: String!) { decide_vet_booking(args: { p_booking: $id, p_vet: $vet, p_decision: $d }) { id } }`,
      { id: booking.id, vet: session.userId, d: decision },
    );
    // A declined visit returns the paid fee to the customer through the gateway.
    if (decision === "decline") await refundForTarget({ bookingId: booking.id });
    notifyBookingDecision(number, decision);
    return decision === "confirm" ? "confirmed" : "declined";
  } catch (error) {
    if (error instanceof HasuraError) {
      if (/slot_taken/.test(error.message)) return "slot-taken";
      if (/booking_not_actionable/.test(error.message)) return "not-actionable";
    }
    throw error;
  }
};

/** The vet types the code the customer gave them after the visit. A correct code moves the fee to the vet's wallet. */
export const completeBooking = async (session: Session, number: string, rawCode: string): Promise<CodeResult> => {
  if (session.role !== "vet") return { status: "unavailable" };
  const code = normalizeCode(rawCode);
  if (!/^\d{6}$/.test(code)) return { status: "invalid" };

  const booking = await findSecret(number, { vet_id: { _eq: session.userId } });
  if (!booking || booking.status !== "confirmed" || booking.payment_status !== "held" || !booking.code_hash) return { status: "unavailable" };
  if (booking.failed_attempts >= MAX_CODE_ATTEMPTS) return { status: "locked" };

  const notCompletable = (error: unknown) => error instanceof HasuraError && /booking_not_completable/.test(error.message);

  if (codeMatches(booking.id, code, booking.code_hash)) {
    try {
      await asBackend(`mutation($id: uuid!, $fee: numeric!) { complete_vet_booking(args: { p_booking: $id, p_fee_rate: $fee }) { id } }`, { id: booking.id, fee: (await getSettings()).vetFeePct / 100 });
      notifyEarning({ bookingId: booking.id });
      return { status: "released" };
    } catch (error) {
      if (notCompletable(error)) return { status: "unavailable" };
      throw error;
    }
  }

  try {
    const result = await asBackend<{ record_failed_booking_code: { failed_attempts: number }[] }>(
      `mutation($id: uuid!, $max: Int!) { record_failed_booking_code(args: { p_booking: $id, p_max: $max }) { failed_attempts } }`,
      { id: booking.id, max: MAX_CODE_ATTEMPTS },
    );
    const used = result.record_failed_booking_code[0]?.failed_attempts ?? MAX_CODE_ATTEMPTS;
    return used >= MAX_CODE_ATTEMPTS ? { status: "locked" } : { status: "wrong", remaining: MAX_CODE_ATTEMPTS - used };
  } catch (error) {
    if (notCompletable(error)) return { status: "unavailable" };
    throw error;
  }
};

/** Opens the animal the customer gave in the booking. The lookup is recorded for the owner, like any other. */
export const openBookingAnimal = async (session: Session, number: string): Promise<LookupResult> => {
  if (session.role !== "vet") return { ok: false, reason: "not-licensed" };
  const data = await asRole<{ vet_bookings: { animal_public_id: string | null }[] }>(
    actorOf(session),
    `query($n: String!) { vet_bookings(where: { booking_number: { _eq: $n }, status: { _in: ["requested", "confirmed", "completed"] } }, limit: 1) { animal_public_id } }`,
    { n: number },
  );
  const id = data.vet_bookings[0]?.animal_public_id;
  return id ? openAnimalForVet(session, id) : { ok: false, reason: "not-found" };
};

export const getVetWallet = async (session: Session): Promise<VetWallet> => {
  const empty: VetWallet = { balance: 0, earned: 0, fees: 0, pending: 0, entries: [] };
  if (session.role !== "vet") return empty;
  const data = await asRole<{
    wallet_transactions: { id: string; type: VetWallet["entries"][number]["type"]; amount: string | number; status: string; description: string; counterparty: string | null; created_at: string }[];
    vet_bookings: { fee: string | number }[];
  }>(
    actorOf(session),
    `{
      wallet_transactions(order_by: { created_at: desc }, limit: 200) { id type amount status description counterparty created_at }
      vet_bookings(where: { payment_status: { _eq: "held" } }) { fee }
    }`,
  );
  const done = data.wallet_transactions.filter((t) => t.status === "completed");
  const sum = (rows: typeof done) => rows.reduce((total, t) => total + Number(t.amount), 0);
  return {
    balance: sum(done),
    earned: sum(done.filter((t) => t.type === "sale")),
    fees: -sum(done.filter((t) => t.type === "fee")),
    pending: data.vet_bookings.reduce((total, b) => total + Number(b.fee), 0),
    entries: data.wallet_transactions.map((t) => ({
      id: t.id, type: t.type, amount: Number(t.amount), description: t.description, counterparty: t.counterparty ?? undefined, at: t.created_at,
    })),
  };
};

/* ---------- The vet's services and speciality ---------- */

export const getOwnVetProfile = async (session: Session): Promise<OwnVetProfile | null> => {
  if (session.role !== "vet") return null;
  const data = await asRole<{
    vet_profiles: { clinic: string; about: string | null; specialties: string[] | string | null }[];
    vet_services: { id: string; name: string; description: string | null; fee: string | number; duration_minutes: number; active: boolean }[];
  }>(
    actorOf(session),
    `{ vet_profiles(limit: 1) { clinic about specialties } vet_services(order_by: { created_at: asc }) { id name description fee duration_minutes active } }`,
  );
  const profile = data.vet_profiles[0];
  if (!profile) return null;
  return {
    clinic: profile.clinic,
    about: profile.about ?? "",
    specialties: asKeys(profile.specialties),
    services: data.vet_services.map((s) => ({ id: s.id, name: s.name, description: s.description ?? undefined, fee: Number(s.fee), durationMinutes: s.duration_minutes, active: s.active })),
  };
};

export const saveVetProfile = async (session: Session, raw: unknown): Promise<string | null> => {
  if (session.role !== "vet") return "Only veterinarians can change this.";
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Check the details.";
  await asBackend(
    `mutation($id: uuid!, $s: [String!]!, $about: String) { update_vet_profiles_by_pk(pk_columns: { user_id: $id }, _set: { specialties: $s, about: $about }) { user_id } }`,
    { id: session.userId, s: parsed.data.specialties, about: parsed.data.about || null },
  );
  return null;
};

export const addVetService = async (session: Session, raw: unknown): Promise<string | null> => {
  if (session.role !== "vet") return "Only veterinarians can change this.";
  const parsed = serviceSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Check the details.";
  const count = await asRole<{ vet_services: { id: string }[] }>(actorOf(session), `{ vet_services(limit: 30) { id } }`);
  if (count.vet_services.length >= 30) return "You can list up to 30 services.";
  await asBackend(`mutation($o: vet_services_insert_input!) { insert_vet_services_one(object: $o) { id } }`, {
    o: { vet_id: session.userId, name: parsed.data.name, description: parsed.data.description || null, fee: parsed.data.fee, duration_minutes: parsed.data.durationMinutes },
  });
  return null;
};

export const setVetServiceActive = async (session: Session, serviceId: string, active: boolean): Promise<boolean> => {
  if (session.role !== "vet" || !/^[0-9a-f-]{36}$/i.test(serviceId)) return false;
  const result = await asBackend<{ update_vet_services: { affected_rows: number } }>(
    `mutation($id: uuid!, $me: uuid!, $active: Boolean!) { update_vet_services(where: { id: { _eq: $id }, vet_id: { _eq: $me } }, _set: { active: $active }) { affected_rows } }`,
    { id: serviceId, me: session.userId, active },
  );
  return result.update_vet_services.affected_rows === 1;
};
