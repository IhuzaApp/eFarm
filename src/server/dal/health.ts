import "server-only";
import { asRole } from "@/server/hasura";
import { actorOf, type Session } from "@/server/session";
import { statusLabel, type BookingStatus } from "@/lib/vets";
import type { Count, FlaggedAnimal, HealthOverview, MonthLifecycle, VetActivity } from "@/lib/health";

const MONTHS = 6;
const typeLabel: Record<string, string> = {
  vaccination: "Vaccinations", treatment: "Treatments", check_up: "Check-ups", medication: "Medication", offspring: "Offspring",
  procedure: "Procedures", weight: "Weights", note: "Notes",
};

interface AnimalRow {
  id: string;
  public_id: string;
  name: string;
  kind: "individual" | "group";
  quantity: number;
  verification_status: string;
  safety_flag: string;
  safety_note: string | null;
  safety_flagged_on: string | null;
  safety_flagged_by_name: string | null;
  owner_user: { full_name: string } | null;
  owner_seller: { name: string } | null;
}
interface RecordRow {
  animal_id: string;
  record_type: string;
  record_date: string;
  vaccine_name: string | null;
  next_due_date: string | null;
  verification_status: string;
  source: string;
  recorded_by_user_id: string | null;
  details: { born?: number; died?: number } | null;
}

const monthKey = (date: string): string => date.slice(0, 7);
const monthLabel = (key: string): string => new Date(`${key}-01T12:00:00Z`).toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

/** The last few calendar months, oldest first, as "YYYY-MM". */
const lastMonths = (now: Date): string[] =>
  Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });

const countBy = <T,>(rows: T[], key: (row: T) => string): Count[] => {
  const map = new Map<string, number>();
  for (const r of rows) map.set(key(r), (map.get(key(r)) ?? 0) + 1);
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

/** Everything an admin needs to see how animals, health records and vets are doing. Admin only. */
export const getHealthOverview = async (session: Session): Promise<HealthOverview | null> => {
  if (session.role !== "admin") return null;

  const data = await asRole<{
    animals: AnimalRow[];
    animal_records: RecordRow[];
    animal_quantity_changes: { change: number; reason: string; changed_on: string; note: string | null }[];
    users: { id: string; full_name: string; status: string; vet_profile: { clinic: string } | null; animal_access_log_aggregate: { aggregate: { count: number } } }[];
    vet_bookings: { vet_id: string; status: BookingStatus; payment_status: string; fee: string | number; urgency: string }[];
    wallet_transactions: { vet_id: string; amount: string | number }[];
  }>(
    actorOf(session),
    `{
      animals { id public_id name kind quantity verification_status safety_flag safety_note safety_flagged_on safety_flagged_by_name owner_user { full_name } owner_seller { name } }
      animal_records(limit: 20000) { animal_id record_type record_date vaccine_name next_due_date verification_status source recorded_by_user_id details }
      animal_quantity_changes(limit: 20000) { change reason changed_on note }
      users(where: { role: { _eq: "veterinarian" } }, order_by: { full_name: asc }) {
        id full_name status vet_profile { clinic } animal_access_log_aggregate { aggregate { count } }
      }
      vet_bookings(limit: 20000) { vet_id status payment_status fee urgency }
      wallet_transactions(where: { vet_id: { _is_null: false }, status: { _eq: "completed" } }, limit: 20000) { vet_id amount }
    }`,
  );

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const soon = new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
  const months = lastMonths(now);

  /* ---------- Vaccinations ---------- */
  const vaccinations = data.animal_records.filter((r) => r.record_type === "vaccination");
  const latestByDose = new Map<string, RecordRow>();
  for (const v of vaccinations) {
    const key = `${v.animal_id}:${(v.vaccine_name ?? "").trim().toLowerCase()}`;
    const seen = latestByDose.get(key);
    if (!seen || v.record_date > seen.record_date) latestByDose.set(key, v);
  }
  const due = [...latestByDose.values()].filter((v) => v.next_due_date);
  const topVaccines = countBy(vaccinations.filter((v) => v.vaccine_name), (v) => v.vaccine_name!.trim()).slice(0, 6);
  const vaccinesPerMonth = months.map((m) => ({ label: monthLabel(m), value: vaccinations.filter((v) => monthKey(v.record_date) === m).length }));

  /* ---------- Births and deaths ---------- */
  // A batch registered from an offspring record also gets a "born" quantity entry that starts with "Born to". That
  // young is already counted by the offspring record, so those entries are skipped to avoid counting twice.
  const lifecycle: MonthLifecycle[] = months.map((m) => {
    let born = 0;
    let died = 0;
    for (const r of data.animal_records) {
      if (r.record_type === "offspring" && monthKey(r.record_date) === m) {
        born += Number(r.details?.born ?? 0);
        died += Number(r.details?.died ?? 0);
      }
    }
    for (const q of data.animal_quantity_changes) {
      if (monthKey(q.changed_on) !== m) continue;
      if (q.reason === "mortality") died += Math.abs(q.change);
      if (q.reason === "born_hatched" && !q.note?.startsWith("Born to")) born += q.change;
    }
    return { month: monthLabel(m), born, died };
  });

  /* ---------- Flagged animals ---------- */
  const lastVaccineOf = (animalId: string) => vaccinations.filter((v) => v.animal_id === animalId).sort((a, b) => b.record_date.localeCompare(a.record_date))[0];
  const flagged: FlaggedAnimal[] = data.animals
    .filter((a) => a.safety_flag === "dangerous")
    .map((a) => {
      const last = lastVaccineOf(a.id);
      return {
        id: a.public_id, name: a.name, owner: a.owner_user?.full_name ?? a.owner_seller?.name ?? "Unknown", note: a.safety_note ?? undefined,
        by: a.safety_flagged_by_name ?? undefined, on: a.safety_flagged_on ?? undefined, lastVaccine: last?.vaccine_name ?? undefined, lastVaccineOn: last?.record_date,
      };
    });

  /* ---------- Vets and their bookings ---------- */
  const vets: VetActivity[] = data.users.map((u) => {
    const mine = data.vet_bookings.filter((b) => b.vet_id === u.id);
    return {
      id: u.id,
      name: u.full_name,
      clinic: u.vet_profile?.clinic,
      status: u.status,
      records: data.animal_records.filter((r) => r.source === "vet" && r.recorded_by_user_id === u.id).length,
      lookups: u.animal_access_log_aggregate.aggregate.count,
      bookingsOpen: mine.filter((b) => b.status === "requested" || b.status === "confirmed").length,
      bookingsDone: mine.filter((b) => b.status === "completed").length,
      earned: data.wallet_transactions.filter((w) => w.vet_id === u.id).reduce((n, w) => n + Number(w.amount), 0),
    };
  });

  const bookingStatuses = countBy(data.vet_bookings, (b) => statusLabel[b.status] ?? b.status);
  const sumFee = (rows: typeof data.vet_bookings) => rows.reduce((n, b) => n + Number(b.fee), 0);

  return {
    totals: {
      animals: data.animals.length,
      head: data.animals.reduce((n, a) => n + a.quantity, 0),
      batches: data.animals.filter((a) => a.kind === "group").length,
      pendingAnimals: data.animals.filter((a) => a.verification_status === "pending").length,
      records: data.animal_records.length,
      unverifiedRecords: data.animal_records.filter((r) => r.verification_status === "unverified" || r.verification_status === "pending").length,
    },
    recordsByType: countBy(data.animal_records.filter((r) => typeLabel[r.record_type]), (r) => typeLabel[r.record_type]),
    vaccines: {
      given: vaccinations.length,
      verified: vaccinations.filter((v) => v.verification_status === "verified").length,
      unverified: vaccinations.filter((v) => v.verification_status !== "verified").length,
      overdue: due.filter((v) => v.next_due_date! < today).length,
      dueSoon: due.filter((v) => v.next_due_date! >= today && v.next_due_date! <= soon).length,
      top: topVaccines,
      perMonth: vaccinesPerMonth,
    },
    lifecycle,
    flagged,
    vets,
    bookings: {
      total: data.vet_bookings.length,
      byStatus: bookingStatuses,
      held: sumFee(data.vet_bookings.filter((b) => b.payment_status === "held")),
      released: sumFee(data.vet_bookings.filter((b) => b.payment_status === "released")),
      urgentWaiting: data.vet_bookings.filter((b) => b.status === "requested" && b.urgency === "urgent").length,
    },
  };
};
