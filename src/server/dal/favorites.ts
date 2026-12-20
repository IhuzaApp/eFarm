import "server-only";
import { asBackend } from "@/server/hasura";

export const listFavoriteIds = async (userId: string): Promise<string[]> => {
  const data = await asBackend<{ favorites: { listing_id: string }[] }>(
    `query($u: uuid!) { favorites(where: { user_id: { _eq: $u } }, order_by: { created_at: desc }) { listing_id } }`,
    { u: userId },
  );
  return data.favorites.map((f) => f.listing_id);
};

export const addFavorites = async (userId: string, listingIds: string[]): Promise<void> => {
  if (listingIds.length === 0) return;
  // Ids saved in a browser may point at listings that no longer exist, so only real ones are kept.
  const found = await asBackend<{ listings: { id: string }[] }>(`query($ids: [uuid!]!) { listings(where: { id: { _in: $ids } }) { id } }`, { ids: listingIds });
  if (found.listings.length === 0) return;
  await asBackend(
    `mutation($o: [favorites_insert_input!]!) { insert_favorites(objects: $o, on_conflict: { constraint: favorites_pkey, update_columns: [] }) { affected_rows } }`,
    { o: found.listings.map((l) => ({ user_id: userId, listing_id: l.id })) },
  );
};

export const removeFavorite = async (userId: string, listingId: string): Promise<void> => {
  await asBackend(
    `mutation($u: uuid!, $l: uuid!) { delete_favorites(where: { user_id: { _eq: $u }, listing_id: { _eq: $l } }) { affected_rows } }`,
    { u: userId, l: listingId },
  );
};
