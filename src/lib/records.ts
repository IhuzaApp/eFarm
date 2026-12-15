import { z } from "zod";

/** What a record in an animal's file looks like when it is typed in, and how it reads afterwards. Shared by the form and the server. */

/** Offered to everyone, then joined by every vaccine name already used on the platform, so nobody has to retype one. */
export const standardVaccines = [
  "Rabies", "DHPP", "FVRCP", "Bordetella", "Leptospirosis", "Newcastle disease", "Gumboro", "Fowl pox", "Marek's disease",
  "Foot-and-mouth disease", "Brucellosis", "Lumpy skin disease", "Anthrax", "PPR", "Swine fever", "Black quarter",
] as const;

export const procedureSuggestions = ["Amputation", "Spay or neuter", "Dental work", "Wound repair", "Tumour removal", "Caesarean section"] as const;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date").refine((d) => !Number.isNaN(Date.parse(d)), "Choose a date");
const optionalDay = z.union([day, z.literal("")]).optional();
const optionalText = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`).optional();

export const generalKinds = ["Note", "Weight", "Treatment", "Check-up"] as const;

export const recordInputSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.enum(generalKinds), date: day, details: z.string().trim().min(3, "Add a few words about what happened").max(500, "Keep it under 500 characters") }),
    z.object({ type: z.literal("Vaccination"), date: day, vaccine: z.string().trim().min(2, "Enter the vaccine name").max(80), nextDue: optionalDay, details: optionalText(300) }),
    z.object({ type: z.literal("Medication"), date: day, medication: z.string().trim().min(2, "Enter the medicine").max(80), dosage: optionalText(200), details: optionalText(300) }),
    z.object({
      type: z.literal("Offspring"),
      date: day,
      born: z.number({ message: "Enter how many were born" }).int("Whole animals only").min(0).max(10_000),
      died: z.number({ message: "Enter how many died" }).int("Whole animals only").min(0).max(10_000),
      details: optionalText(300),
      /** Register the young that are alive. Each gets its own ID, or the whole batch gets one, depending on the animal. */
      registerYoung: z.boolean().optional(),
      youngNames: z.array(z.string().trim().max(60, "Keep each name under 60 characters")).max(50).optional(),
    }),
    z.object({ type: z.literal("Procedure"), date: day, procedure: z.string().trim().min(2, "Enter the procedure").max(80), site: optionalText(100), details: optionalText(300) }),
  ])
  .superRefine((r, ctx) => {
    if (r.date > new Date().toISOString().slice(0, 10)) ctx.addIssue({ code: "custom", path: ["date"], message: "The date can't be in the future" });
    if (r.type === "Vaccination" && r.nextDue && r.nextDue <= r.date) ctx.addIssue({ code: "custom", path: ["nextDue"], message: "The next dose must be after this one" });
    if (r.type === "Offspring") {
      if (r.born + r.died === 0) ctx.addIssue({ code: "custom", path: ["born"], message: "Enter how many were born or died" });
      if (r.died > r.born) ctx.addIssue({ code: "custom", path: ["died"], message: "More died than were born" });
      if (r.registerYoung && r.born - r.died < 1) ctx.addIssue({ code: "custom", path: ["born"], message: "None are alive, so there is nothing to register" });
    }
  });

export type RecordInput = z.infer<typeof recordInputSchema>;

/** The most young that are registered one by one. More than this is not a litter, so register a batch instead. */
export const MAX_INDIVIDUAL_YOUNG = 30;

const joinParts = (...parts: (string | undefined)[]) => parts.map((p) => p?.trim()).filter(Boolean).join(". ");

/** The line shown in the history, and the columns the database keeps beside it. */
export const describeRecord = (r: RecordInput): { summary: string; vaccine?: string; nextDue?: string; details?: Record<string, unknown> } => {
  switch (r.type) {
    case "Vaccination":
      return { summary: joinParts(r.vaccine, r.details), vaccine: r.vaccine, nextDue: r.nextDue || undefined };
    case "Medication":
      return { summary: joinParts(`Prescribed ${r.medication}`, r.dosage, r.details), details: { medication: r.medication, dosage: r.dosage ?? null } };
    case "Offspring": {
      const alive = r.born - r.died;
      const text = `${r.born} born, ${r.died} died, ${alive} alive`;
      return { summary: joinParts(text, r.details), details: { born: r.born, died: r.died } };
    }
    case "Procedure":
      return { summary: joinParts(r.site ? `${r.procedure}, ${r.site}` : r.procedure, r.details), details: { procedure: r.procedure, site: r.site ?? null } };
    default:
      return { summary: r.details };
  }
};

export const safetyNoteSchema = z.string().trim().min(5, "Say what happened, in a few words").max(300, "Keep it under 300 characters");

/** Case and spacing do not make a new vaccine. */
export const sameName = (a: string, b: string): boolean => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();
