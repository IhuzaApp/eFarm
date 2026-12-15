import { z } from "zod";
import { sellerKinds } from "@/lib/accounts";
import { countryByName } from "@/lib/countries";
import { phoneSchema } from "@/lib/phone";

/** The account details a signed-in person can see and change in Settings. */

const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `Enter ${label}`).max(max, `Keep ${label} under ${max} characters`);

export const profileSchema = z.object({
  fullName: text("your full name", 2, 80),
  phone: phoneSchema,
  country: text("your country", 2, 60).refine((v) => !!countryByName(v), "Choose your country from the list"),
  city: text("your city", 2, 60),
  district: z.string().trim().max(60, "Keep it under 60 characters"),
  // Seller accounts only.
  businessName: z.string().trim().max(80, "Keep it under 80 characters"),
  sellerKind: z.union([z.enum(sellerKinds), z.literal("")]),
  about: z.string().trim().max(280, "Keep it under 280 characters"),
});
export type ProfileValues = z.infer<typeof profileSchema>;

export interface Profile extends ProfileValues {
  email: string;
  accountRole: "buyer" | "seller" | "veterinarian" | "admin";
  /** Present for sellers. A verified seller's business name and kind are locked. */
  seller?: { verified: boolean; status: string };
}

export type ProfileResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Partial<Record<keyof ProfileValues, string>> };

export interface CompletionItem {
  id: string;
  /** What is still to do, in the words shown to the person. */
  todo: string;
  done: boolean;
  /** The settings tab where it is filled in. */
  tab: "profile" | "documents";
}

/** How complete a profile is. Everything on the Settings page counts, and sellers also need a verification document. */
export const profileCompletion = (p: Profile, documents: number): { items: CompletionItem[]; percent: number } => {
  const filled = (v: string) => v.trim().length > 0;
  const items: CompletionItem[] = [
    { id: "fullName", todo: "Add your full name", done: filled(p.fullName), tab: "profile" },
    { id: "email", todo: "Add your email", done: filled(p.email), tab: "profile" },
    { id: "phone", todo: "Add your phone number", done: filled(p.phone), tab: "profile" },
    { id: "country", todo: "Choose your country", done: filled(p.country), tab: "profile" },
    { id: "city", todo: "Add your city", done: filled(p.city), tab: "profile" },
    { id: "district", todo: "Add your district", done: filled(p.district), tab: "profile" },
  ];
  if (p.seller) {
    items.push(
      { id: "businessName", todo: "Add your business or seller name", done: filled(p.businessName), tab: "profile" },
      { id: "sellerKind", todo: "Choose what kind of seller you are", done: filled(p.sellerKind), tab: "profile" },
      { id: "about", todo: "Write a short description of your business", done: filled(p.about), tab: "profile" },
      { id: "documents", todo: "Upload a verification document", done: documents > 0, tab: "documents" },
    );
  }
  const done = items.filter((i) => i.done).length;
  return { items, percent: Math.round((done / items.length) * 100) };
};
