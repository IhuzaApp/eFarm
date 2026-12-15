import { z } from "zod";

/** What an owner or seller fills in to register an animal. The server checks it again. */

export const identifierKinds = ["Microchip", "Ear tag", "Ring", "Tattoo"] as const;
export const genders = ["male", "female", "unknown"] as const;

export const registerAnimalSchema = z.object({
  name: z.string().trim().min(2, "Give the animal a name, at least 2 letters").max(60, "Keep the name under 60 characters"),
  category: z.string().trim().min(1, "Choose what kind of animal this is").max(40),
  breed: z.string().trim().max(60, "Keep the breed under 60 characters"),
  gender: z.enum(genders),
  dateOfBirth: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Enter a date"),
  quantity: z.number("Enter how many").int("Use a whole number").min(1, "At least 1").max(10000, "At most 10,000"),
  identifierKind: z.union([z.enum(identifierKinds), z.literal("")]),
  forSale: z.boolean(),
  note: z.string().trim().max(200, "Keep the note under 200 characters"),
});

export type RegisterAnimalValues = z.infer<typeof registerAnimalSchema>;

export type RegisterAnimalResult =
  | { ok: true; id: string }
  | { ok: false; message: string; fieldErrors?: Partial<Record<keyof RegisterAnimalValues, string>> };
