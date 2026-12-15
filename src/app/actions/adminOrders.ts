"use server";

import { z } from "zod";
import type { OrderDetailResult } from "@/lib/adminOrders";
import { getAdminOrderDetail } from "@/server/dal/adminOrders";
import { getSession } from "@/server/session";

const orderNumber = z.string().regex(/^[A-Z]{2,3}-\d{3,6}$/);

/** An admin opens one order to see its details and what has happened to it. */
export async function getOrderDetailAction(number: string): Promise<OrderDetailResult> {
  const parsed = orderNumber.safeParse(number);
  const session = await getSession();
  return parsed.success && session ? getAdminOrderDetail(session, parsed.data) : { ok: false };
}
