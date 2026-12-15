"use server";

import { revalidatePath } from "next/cache";
import type { ProfileResult } from "@/lib/profile";
import { updateProfile } from "@/server/dal/profile";
import { getSession } from "@/server/session";

/** Saves the signed-in person's own details. */
export async function updateProfileAction(input: unknown): Promise<ProfileResult> {
  const result = await updateProfile(await getSession(), input);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
