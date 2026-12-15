import "server-only";
import { SELLER_TERMS_VERSION, upgradeSellerSchema, type UpgradeSellerResult } from "@/lib/seller-terms";
import { HasuraError, asBackend } from "@/server/hasura";
import type { Session } from "@/server/session";

/**
 * Turns an owner (buyer) account into a seller account. The account keeps everything it had, because a seller is a buyer too.
 * The seller profile starts pending until an admin verifies it, and the accepted terms version is saved with it.
 * A buyer can become a seller, but a seller cannot go back, and veterinarians and admins cannot become sellers.
 */
export const upgradeToSeller = async (session: Session | null, raw: unknown): Promise<UpgradeSellerResult> => {
  if (!session) return { ok: false, message: "Sign in to become a seller." };
  if (session.role === "seller") return { ok: false, message: "You are already a seller." };
  if (session.role !== "buyer") return { ok: false, message: "Only owner accounts can become sellers." };

  const parsed = upgradeSellerSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;

  const user = await asBackend<{ users_by_pk: { city: string | null; district: string | null; role: string } | null }>(
    `query($id: uuid!) { users_by_pk(id: $id) { city district role } }`,
    { id: session.userId },
  );
  if (!user.users_by_pk || user.users_by_pk.role !== "buyer") return { ok: false, message: "Only owner accounts can become sellers." };

  try {
    // Both changes run in one request, so the account is never half upgraded.
    await asBackend(
      `mutation($seller: sellers_insert_input!, $id: uuid!) {
        insert_sellers_one(object: $seller) { id }
        update_users_by_pk(pk_columns: { id: $id }, _set: { role: "seller" }) { id }
      }`,
      {
        id: session.userId,
        seller: {
          user_id: session.userId,
          name: v.businessName,
          kind: v.sellerKind,
          city: user.users_by_pk.city,
          district: user.users_by_pk.district,
          verification_status: "pending",
          terms_version: SELLER_TERMS_VERSION,
          terms_accepted_at: new Date().toISOString(),
        },
      },
    );
  } catch (error) {
    if (error instanceof HasuraError && /sellers_user_id_key|uniqueness violation/i.test(error.message)) return { ok: false, message: "You are already a seller." };
    throw error;
  }
  return { ok: true };
};
