"use server";

import { revalidatePath } from "next/cache";
import { deleteMedia } from "@/server/dal/media";
import { getSession } from "@/server/session";

/** Removes a file the signed-in user is allowed to remove. Returns true when it is gone. */
export async function deleteMediaAction(id: string): Promise<boolean> {
  const done = await deleteMedia(await getSession(), id);
  if (done) revalidatePath("/", "layout");
  return done;
}
