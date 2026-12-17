"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { RegisterAnimalResult } from "@/lib/animal-form";
import { recordInputSchema } from "@/lib/records";
import { offerAnimalForSale, registerAnimal, withdrawAnimalFromSale, type SaleChangeResult } from "@/server/dal/animals";
import {
  addAnimalRecord, listVaccineNames, openAnimalForVet, setAnimalVerification, setSafetyFlag, setVetStatus, type AddRecordResult, type LookupResult, type VerificationOutcome,
} from "@/server/dal/registry";
import { getSession } from "@/server/session";

/** An owner or seller registers an animal. Returns its new permanent ID. */
export async function registerAnimalAction(input: unknown, mode: unknown): Promise<RegisterAnimalResult> {
  if (mode !== "personal" && mode !== "seller") return { ok: false, message: "Something went wrong. Reload the page and try again." };
  const result = await registerAnimal(await getSession(), input, mode);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** A vet opens an animal by its ID. */
export async function findAnimalAction(id: string): Promise<LookupResult> {
  const session = await getSession();
  if (!session || typeof id !== "string" || id.length > 32) return { ok: false, reason: "not-licensed" };
  return openAnimalForVet(session, id);
}

export type AddRecordActionResult = AddRecordResult;

/** An owner or a licensed vet adds a record to an animal's file. */
export async function addRecordAction(animalId: string, input: unknown): Promise<AddRecordActionResult> {
  const parsed = recordInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", message: parsed.error.issues[0]?.message ?? "Check the details and try again." };
  const session = await getSession();
  if (!session || !/^EF-[A-Z]{3}-\d{4}$/.test(animalId)) return { ok: false, reason: "not-allowed" };
  return addAnimalRecord(session, animalId, parsed.data);
}

/** Vaccine names already used on the platform, for the quick-pick. */
export async function vaccineNamesAction(): Promise<string[]> {
  const session = await getSession();
  return session ? listVaccineNames(session) : [];
}

/** A vet flags an animal as dangerous, or lifts the flag. */
export async function setSafetyFlagAction(animalId: string, flagged: boolean, note: string): Promise<AddRecordActionResult> {
  const session = await getSession();
  if (!session || typeof flagged !== "boolean" || typeof note !== "string" || !/^EF-[A-Z]{3}-\d{4}$/.test(animalId)) return { ok: false, reason: "not-allowed" };
  return setSafetyFlag(session, animalId, flagged, note);
}

/** An admin verifies, rejects or reopens an animal that is offered for sale. */
export async function setAnimalVerificationAction(animalId: string, status: "pending" | "verified" | "rejected"): Promise<VerificationOutcome> {
  const session = await getSession();
  if (!session || !/^EF-[A-Z]{3}-\d{4}$/.test(animalId) || !["pending", "verified", "rejected"].includes(status)) return { ok: false, message: "Something went wrong. Reload and try again." };
  const result = await setAnimalVerification(session, animalId, status);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** A seller offers one of their private animals for sale, at a price. */
export async function offerForSaleAction(animalId: string, price: string): Promise<SaleChangeResult> {
  if (!/^EF-[A-Z]{3}-\d{4}$/.test(animalId) || typeof price !== "string") return { ok: false, message: "Something went wrong. Reload and try again." };
  const result = await offerAnimalForSale(await getSession(), animalId, price);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** A seller takes an animal that is waiting for approval off the sale list. */
export async function withdrawFromSaleAction(animalId: string): Promise<SaleChangeResult> {
  if (!/^EF-[A-Z]{3}-\d{4}$/.test(animalId)) return { ok: false, message: "Something went wrong. Reload and try again." };
  const result = await withdrawAnimalFromSale(await getSession(), animalId);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** An admin approves, rejects, suspends or reinstates a veterinarian. */
export async function setVetStatusAction(userId: string, status: "active" | "pending" | "suspended" | "rejected"): Promise<boolean> {
  const session = await getSession();
  if (!session || !z.uuid().safeParse(userId).success || !["active", "pending", "suspended", "rejected"].includes(status)) return false;
  return setVetStatus(session, userId, status);
}
