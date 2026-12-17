"use server";

import { revalidatePath } from "next/cache";
import { setCategoryEnabled, setListingStatus, setRecordVerification, setSellerStatus, setUserStatus } from "@/server/dal/adminData";
import { getSession } from "@/server/session";
import type { AdminActionResult } from "@/types/adminData";

/** Each action checks that the caller is an admin, makes the change, writes the audit log and refreshes the pages that show it. */
const done = async (run: () => Promise<AdminActionResult>): Promise<AdminActionResult> => {
  const result = await run();
  if (result.ok) revalidatePath("/", "layout");
  return result;
};

export async function setSellerStatusAction(sellerId: string, status: string) {
  return done(async () => setSellerStatus(await getSession(), sellerId, status));
}

export async function setUserStatusAction(userId: string, status: string) {
  return done(async () => setUserStatus(await getSession(), userId, status));
}

export async function setListingStatusAction(listingId: string, status: string, reason?: string) {
  return done(async () => setListingStatus(await getSession(), listingId, status, typeof reason === "string" ? reason : undefined));
}

export async function setRecordVerificationAction(source: string, recordId: string, status: string) {
  return done(async () => setRecordVerification(await getSession(), source, recordId, status));
}

export async function setCategoryEnabledAction(categoryId: string, enabled: boolean) {
  return done(async () => setCategoryEnabled(await getSession(), categoryId, enabled));
}
