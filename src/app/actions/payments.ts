"use server";

import { revalidatePath } from "next/cache";
import type { PaymentOptions, PaymentView, PayoutRequestResult, StartPaymentResult } from "@/lib/payments";
import { getPaymentOptions } from "@/server/dal/gateways";
import { getSettings } from "@/server/dal/settings";
import { cancelPayment, refreshPayment, requestPayout, startPayment } from "@/server/dal/payments";
import { getSession } from "@/server/session";

/** Which ways of paying can be chosen right now, so a method that is down is greyed out instead of failing. */
export async function paymentOptionsAction(): Promise<PaymentOptions> {
  if (!(await getSession())) return { mobileGateway: "azampay", unavailable: {} };
  return { ...(await getPaymentOptions()), settings: await getSettings() };
}

/** Starts paying for an order or a vet booking. Nothing is marked paid here: that only happens after the gateway confirms. */
export async function startPaymentAction(input: unknown): Promise<StartPaymentResult> {
  return startPayment(await getSession(), input);
}

/** Asks the gateway where a payment stands. The payer's page calls this every few seconds while they wait. */
export async function refreshPaymentAction(id: string): Promise<PaymentView | null> {
  const view = await refreshPayment(await getSession(), id);
  if (view?.applied) revalidatePath("/", "layout");
  return view ?? null;
}

export async function cancelPaymentAction(id: string): Promise<boolean> {
  return cancelPayment(await getSession(), id);
}

/** A seller or vet asks to be paid out to their MTN number. */
export async function requestPayoutAction(input: unknown): Promise<PayoutRequestResult> {
  const result = await requestPayout(await getSession(), input);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
