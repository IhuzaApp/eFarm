import "server-only";
import { profileSchema, type Profile, type ProfileResult } from "@/lib/profile";
import { asBackend } from "@/server/hasura";
import type { Session } from "@/server/session";

/** The signed-in person's own account details. The user is always the session's user, never an ID from the browser. */

interface UserRow {
  email: string;
  full_name: string;
  phone: string | null;
  country: string | null;
  city: string | null;
  district: string | null;
  role: Profile["accountRole"];
  sellers: { id: string; name: string; kind: string; about: string | null; verification_status: string }[];
}

export const getProfile = async (session: Session): Promise<Profile | null> => {
  const data = await asBackend<{ users_by_pk: UserRow | null }>(
    `query($id: uuid!) { users_by_pk(id: $id) { email full_name phone country city district role sellers(limit: 1) { id name kind about verification_status } } }`,
    { id: session.userId },
  );
  const u = data.users_by_pk;
  if (!u) return null;
  const seller = u.sellers[0];
  return {
    email: u.email,
    accountRole: u.role,
    fullName: u.full_name,
    phone: u.phone ?? "",
    country: u.country ?? "",
    city: u.city ?? "",
    district: u.district ?? "",
    businessName: seller?.name ?? "",
    sellerKind: (seller?.kind as Profile["sellerKind"] | undefined) ?? "",
    about: seller?.about ?? "",
    seller: seller ? { verified: seller.verification_status === "verified", status: seller.verification_status } : undefined,
  };
};

export const updateProfile = async (session: Session | null, raw: unknown): Promise<ProfileResult> => {
  if (!session) return { ok: false, message: "Sign in to change your settings." };
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  const district = v.district || null;

  const current = await getProfile(session);
  if (!current) return { ok: false, message: "Your account could not be found." };

  const isSeller = session.role === "seller" && !!session.sellerId;
  if (isSeller && !current.seller?.verified) {
    if (v.businessName.length < 2) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { businessName: "Enter your business or seller name" } };
    if (!v.sellerKind) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { sellerKind: "Choose what kind of seller you are" } };
  }

  await asBackend(
    `mutation($id: uuid!, $set: users_set_input!) { update_users_by_pk(pk_columns: { id: $id }, _set: $set) { id } }`,
    { id: session.userId, set: { full_name: v.fullName, phone: v.phone, country: v.country, city: v.city, district, updated_at: "now()" } },
  );

  if (isSeller) {
    // A verified seller's name and kind are what buyers trusted, so they stay locked. Everything else can change.
    const locked = current.seller?.verified;
    await asBackend(
      `mutation($id: uuid!, $set: sellers_set_input!) { update_sellers_by_pk(pk_columns: { id: $id }, _set: $set) { id } }`,
      {
        id: session.sellerId,
        set: {
          ...(locked ? {} : { name: v.businessName, kind: v.sellerKind }),
          about: v.about || null,
          city: v.city,
          district,
          updated_at: "now()",
        },
      },
    );
  }
  return { ok: true };
};
