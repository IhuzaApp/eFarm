"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { PlaceOrderResult } from "@/lib/order-request";
import { decideOrder, placeOrder, type DecideResult } from "@/server/dal/orders";
import { getSession } from "@/server/session";

const orderNumber = z.string().regex(/^[A-Z]{2,3}-\d{3,6}$/);

/** A buyer asks for an animal. The seller reserves it, and then the buyer pays. */
export async function placeOrderAction(input: unknown): Promise<PlaceOrderResult> {
  const result = await placeOrder(await getSession(), input);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** A seller reserves or declines an order that is waiting for them. */
export async function decideOrderAction(order: string, decision: "reserve" | "decline"): Promise<DecideResult> {
  const parsed = orderNumber.safeParse(order);
  const session = await getSession();
  if (!parsed.success || !session || (decision !== "reserve" && decision !== "decline")) return "not-actionable";
  return decideOrder(session, parsed.data, decision);
}
