"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { bookingSchema, type BookingInput, type BookingResult } from "@/lib/vets";
import {
  addVetService, completeBooking, decideBooking, openBookingAnimal, revealBookingCode, saveVetProfile, setVetServiceActive,
  createBooking, type DecideBookingResult, type RevealResult,
} from "@/server/dal/vets";
import { bookingCancelQuote, cancelBookingByCustomer, type CancelQuote, type CancelResult } from "@/server/dal/cancellations";
import type { LookupResult } from "@/server/dal/registry";
import { getSession } from "@/server/session";
import type { CodeResult } from "@/types/orders";

const bookingNumber = z.string().regex(/^VB-\d{4,8}$/);

export async function createBookingAction(input: BookingInput): Promise<BookingResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in to book a vet." };
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the booking details." };
  return createBooking(session, parsed.data);
}

export async function cancelBookingAction(number: string): Promise<CancelResult> {
  const parsed = bookingNumber.safeParse(number);
  const session = await getSession();
  if (!parsed.success || !session) return { ok: false, error: "This booking cannot be cancelled." };
  const result = await cancelBookingByCustomer(session, parsed.data);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** What cancelling this booking would cost, or why it cannot be cancelled, so the person is told before they confirm. */
export async function bookingCancelQuoteAction(number: string): Promise<CancelQuote | null> {
  const parsed = bookingNumber.safeParse(number);
  return parsed.success ? ((await bookingCancelQuote(await getSession(), parsed.data)) ?? null) : null;
}

export async function revealBookingCodeAction(number: string): Promise<RevealResult> {
  const parsed = bookingNumber.safeParse(number);
  const session = await getSession();
  return parsed.success && session ? revealBookingCode(session, parsed.data) : { ok: false };
}

export async function decideBookingAction(number: string, decision: "confirm" | "decline"): Promise<DecideBookingResult> {
  const parsed = bookingNumber.safeParse(number);
  const session = await getSession();
  if (!parsed.success || !session || (decision !== "confirm" && decision !== "decline")) return "not-actionable";
  return decideBooking(session, parsed.data, decision);
}

export async function completeBookingAction(number: string, code: string): Promise<CodeResult> {
  const parsed = bookingNumber.safeParse(number);
  if (!parsed.success || typeof code !== "string" || code.length > 16) return { status: "invalid" };
  const session = await getSession();
  return session ? completeBooking(session, parsed.data, code) : { status: "unavailable" };
}

export async function openBookingAnimalAction(number: string): Promise<LookupResult> {
  const parsed = bookingNumber.safeParse(number);
  const session = await getSession();
  return parsed.success && session ? openBookingAnimal(session, parsed.data) : { ok: false, reason: "not-found" };
}

/** Both return an error message, or null when saved. */
export async function saveVetProfileAction(input: unknown): Promise<string | null> {
  const session = await getSession();
  return session ? saveVetProfile(session, input) : "Sign in again.";
}

export async function addVetServiceAction(input: unknown): Promise<string | null> {
  const session = await getSession();
  return session ? addVetService(session, input) : "Sign in again.";
}

export async function setVetServiceActiveAction(serviceId: string, active: boolean): Promise<boolean> {
  const session = await getSession();
  return session && typeof active === "boolean" ? setVetServiceActive(session, serviceId, active) : false;
}
