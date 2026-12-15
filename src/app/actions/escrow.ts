"use server";

import { z } from "zod";
import { revealCodeToAdmin, revealCodeToBuyer, submitConfirmationCode, type RevealResult } from "@/server/dal/escrow";
import { getSession } from "@/server/session";
import type { CodeResult } from "@/types/orders";

const orderNumber = z.string().regex(/^[A-Z]{2,3}-\d{3,6}$/);

/** The seller enters the code the buyer gave them. */
export async function submitCodeAction(order: string, code: string): Promise<CodeResult> {
  const parsed = orderNumber.safeParse(order);
  if (!parsed.success || typeof code !== "string" || code.length > 16) return { status: "invalid" };
  const session = await getSession();
  if (!session) return { status: "unavailable" };
  return submitConfirmationCode(session, parsed.data, code);
}

/** The buyer looks up the code for their own order. */
export async function revealBuyerCodeAction(order: string): Promise<RevealResult> {
  const parsed = orderNumber.safeParse(order);
  const session = await getSession();
  return parsed.success && session ? revealCodeToBuyer(session, parsed.data) : { ok: false };
}

/** An admin looks at a code. The look is recorded in the audit log. */
export async function revealAdminCodeAction(order: string): Promise<RevealResult> {
  const parsed = orderNumber.safeParse(order);
  const session = await getSession();
  return parsed.success && session ? revealCodeToAdmin(session, parsed.data) : { ok: false };
}
