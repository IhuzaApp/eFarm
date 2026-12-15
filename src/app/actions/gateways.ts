"use server";

import { revalidatePath } from "next/cache";
import type { MoneyResult } from "@/lib/finance";
import { checkGatewaysNow, setGatewayMode, type GatewayMode } from "@/server/dal/gateways";
import { getSession } from "@/server/session";

/** Checks both gateways now, from the monitor page. */
export async function checkGatewaysAction(): Promise<boolean> {
  const ok = await checkGatewaysNow(await getSession());
  if (ok) revalidatePath("/admin/gateways");
  return ok;
}

/** Chooses which gateway mobile money goes through. It asks for the admin's password. */
export async function setGatewayModeAction(mode: GatewayMode, password: string): Promise<MoneyResult> {
  const result = await setGatewayMode(await getSession(), mode, password);
  if (result === "done") revalidatePath("/admin/gateways");
  return result;
}
