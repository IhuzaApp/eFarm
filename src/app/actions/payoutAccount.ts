"use server";

import { revalidatePath } from "next/cache";
import type { SavePayoutAccountResult } from "@/lib/payout-account";
import { savePayoutAccount } from "@/server/dal/payoutAccounts";
import { getSession } from "@/server/session";

export async function savePayoutAccountAction(input: unknown): Promise<SavePayoutAccountResult> {
  const result = await savePayoutAccount(await getSession(), input);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
