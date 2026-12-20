"use server";

import { addFavorites, listFavoriteIds, removeFavorite } from "@/server/dal/favorites";
import { getSession } from "@/server/session";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in person's saved listings, after adding any the visitor saved before signing in. Null for a guest. */
export async function syncFavorites(guestIds: string[]): Promise<string[] | null> {
  const session = await getSession();
  if (!session) return null;
  try {
    await addFavorites(session.userId, guestIds.filter((id) => uuid.test(id)).slice(0, 200));
    return await listFavoriteIds(session.userId);
  } catch {
    return null;
  }
}

export async function setFavoriteSaved(listingId: string, saved: boolean): Promise<boolean> {
  const session = await getSession();
  if (!session || !uuid.test(listingId)) return false;
  try {
    if (saved) await addFavorites(session.userId, [listingId]);
    else await removeFavorite(session.userId, listingId);
    return true;
  } catch {
    return false;
  }
}
