"use server";

import { revalidatePath } from "next/cache";
import { saveSettings, type SaveSettingsResult } from "@/server/dal/settings";
import type { MoneyResult } from "@/lib/finance";
import { getSession } from "@/server/session";

/** Saves the fees, percentages and limits. Asks for the admin's password. */
export async function saveSettingsAction(values: unknown, password: string): Promise<SaveSettingsResult | MoneyResult> {
  const result = await saveSettings(await getSession(), values, password);
  if (typeof result === "object" && result.ok) revalidatePath("/", "layout");
  return result;
}
