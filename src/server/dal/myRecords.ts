import "server-only";
import { asRole } from "@/server/hasura";
import { personalActorOf, canBuy, type Session } from "@/server/session";
import type { RecordVerification } from "@/types/registry";

export interface MyRecord {
  id: string;
  animalId: string;
  animalName: string;
  categoryId: string;
  /** "vaccination", "visit" (check-up, treatment or procedure) or "medication". */
  group: "vaccination" | "visit" | "medication";
  title: string;
  summary: string;
  date: string;
  nextDue?: string;
  by: string;
  verification: RecordVerification;
}

const groupOf = (type: string): MyRecord["group"] | undefined =>
  type === "vaccination" ? "vaccination" : type === "medication" ? "medication" : type === "check_up" || type === "treatment" || type === "procedure" ? "visit" : undefined;

/** Health records of the animals the signed-in person owns, newest first. */
export const listMyRecords = async (session: Session): Promise<{ animals: { id: string; name: string; categoryId: string }[]; records: MyRecord[] }> => {
  if (!canBuy(session)) return { animals: [], records: [] };
  const data = await asRole<{
    animals: {
      public_id: string; name: string; category: { slug: string };
      animal_records: { id: string; record_type: string; record_date: string; summary: string; vaccine_name: string | null; next_due_date: string | null; recorded_by_name: string; verification_status: RecordVerification }[];
    }[];
  }>(
    personalActorOf(session),
    `query($me: uuid!) { animals(where: { owner_user_id: { _eq: $me } }, order_by: { name: asc }) {
        public_id name category { slug }
        animal_records(where: { record_type: { _in: ["vaccination", "medication", "check_up", "treatment", "procedure"] } }, order_by: { record_date: desc }) {
          id record_type record_date summary vaccine_name next_due_date recorded_by_name verification_status
        }
    } }`,
    { me: session.userId },
  );

  const records: MyRecord[] = [];
  for (const a of data.animals) {
    for (const r of a.animal_records) {
      const group = groupOf(r.record_type);
      if (!group) continue;
      records.push({
        id: r.id, animalId: a.public_id, animalName: a.name, categoryId: a.category.slug, group, title: r.vaccine_name ?? r.summary, summary: r.summary,
        date: r.record_date, nextDue: r.next_due_date ?? undefined, by: r.recorded_by_name, verification: r.verification_status,
      });
    }
  }
  records.sort((a, b) => b.date.localeCompare(a.date));
  return { animals: data.animals.map((a) => ({ id: a.public_id, name: a.name, categoryId: a.category.slug })), records };
};
