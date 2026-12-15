"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cancelOrder, orderCancelQuote, type CancelQuote, type CancelResult } from "@/server/dal/cancellations";
import { getSession } from "@/server/session";

const orderNumber = z.string().regex(/^[A-Z]{2,3}-\d{3,6}$/);

/** What cancelling this order would cost, or why it cannot be cancelled, so the buyer is told before they confirm. */
export async function orderCancelQuoteAction(number: string): Promise<CancelQuote | null> {
  const parsed = orderNumber.safeParse(number);
  return parsed.success ? ((await orderCancelQuote(await getSession(), parsed.data)) ?? null) : null;
}

/** The buyer cancels an order. A paid order is refunded less the cancellation fee. */
export async function cancelOrderAction(number: string): Promise<CancelResult> {
  const parsed = orderNumber.safeParse(number);
  if (!parsed.success) return { ok: false, error: "This order cannot be cancelled." };
  const result = await cancelOrder(await getSession(), parsed.data);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
