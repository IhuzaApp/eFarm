"use server";

import { revalidatePath } from "next/cache";
import type { UpgradeSellerResult } from "@/lib/seller-terms";
import { upgradeToSeller } from "@/server/dal/seller-upgrade";
import { createSession, getSession } from "@/server/session";

/** A signed-in owner accepts the seller terms and becomes a seller. */
export async function upgradeToSellerAction(input: unknown): Promise<UpgradeSellerResult> {
  const session = await getSession();
  const result = await upgradeToSeller(session, input);
  if (result.ok && session) {
    // The sign-in cookie carries the role, so it is issued again as a seller.
    await createSession(session.userId, "seller");
    revalidatePath("/", "layout");
  }
  return result;
}
