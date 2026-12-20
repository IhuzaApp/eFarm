import "server-only";
import { z } from "zod";
import { asBackend } from "@/server/hasura";
import { notifyAccountDecision } from "@/server/notify";
import { getPayoutAccount } from "@/server/dal/payoutAccounts";
import type { Session } from "@/server/session";
import { formatMoney } from "@/lib/utils";
import { getSettings } from "@/server/dal/settings";
import type {
  AdminActionResult, AdminCategoryRow, AdminListingRow, AdminPerson, AdminRecordRow, AdminSellerRow, AdminStats, AdminUserRow, AdminWaiting, OrderGroup,
  ListingState, RecordState, SellerState, UserRoleName, UserState,
} from "@/types/adminData";

/** Sellers, users, listings, health records and categories for the admin console. Every function checks the caller is an admin first. */

const isAdmin = (session: Session | null): session is Session => !!session && session.role === "admin";
const NOT_ALLOWED: AdminActionResult = { ok: false, message: "Only an admin can do this." };
const REVIEWED_RECORDS = ["vaccination", "treatment", "check_up", "procedure", "medication"];

const audit = (session: Session, action: string, target: string, area: string) =>
  asBackend(
    `mutation($o: audit_log_insert_input!) { insert_audit_log_one(object: $o) { id } }`,
    { o: { actor_user_id: session.userId, actor_name: session.name, action, target, area } },
  );

/* ---------- What is waiting ---------- */

export const adminWaiting = async (session: Session): Promise<AdminWaiting> => {
  if (!isAdmin(session)) return { sellers: 0, users: 0, listings: 0, records: 0 };
  const data = await asBackend<Record<"s" | "u" | "l" | "r" | "c", { aggregate: { count: number } }>>(
    `{ s: sellers_aggregate(where: { verification_status: { _eq: "pending" } }) { aggregate { count } }
       u: users_aggregate(where: { status: { _eq: "pending" }, role: { _in: ["buyer", "seller"] } }) { aggregate { count } }
       l: listings_aggregate(where: { status: { _in: ["pending_review", "flagged"] } }) { aggregate { count } }
       r: animal_records_aggregate(where: { verification_status: { _in: ["unverified", "pending"] }, record_type: { _in: ${JSON.stringify(REVIEWED_RECORDS)} } }) { aggregate { count } }
       c: health_certificates_aggregate(where: { verification_status: { _in: ["unverified", "pending"] } }) { aggregate { count } } }`,
  );
  return { sellers: data.s.aggregate.count, users: data.u.aggregate.count, listings: data.l.aggregate.count, records: data.r.aggregate.count + data.c.aggregate.count };
};

/* ---------- Sellers ---------- */

export const listSellersForAdmin = async (session: Session): Promise<AdminSellerRow[]> => {
  if (!isAdmin(session)) return [];
  const data = await asBackend<{
    sellers: { id: string; name: string; kind: string; city: string | null; verification_status: SellerState; created_at: string; user: { email: string; phone: string | null }; listings_aggregate: { aggregate: { count: number } } }[];
  }>(
    `{ sellers(order_by: { created_at: desc }) {
        id name kind city verification_status created_at
        user { email phone }
        listings_aggregate(where: { status: { _in: ["active", "pending_review", "flagged"] } }) { aggregate { count } }
    } }`,
  );
  return data.sellers.map((s) => ({
    id: s.id, name: s.name, kind: s.kind, city: s.city ?? "", email: s.user.email, phone: s.user.phone, status: s.verification_status,
    submitted: s.created_at, listings: s.listings_aggregate.aggregate.count,
  }));
};

const sellerActions: Record<SellerState, string> = { verified: "Verified seller", rejected: "Rejected seller", suspended: "Suspended seller", pending: "Reopened seller application" };

export const setSellerStatus = async (session: Session | null, sellerId: unknown, status: unknown): Promise<AdminActionResult> => {
  if (!isAdmin(session)) return NOT_ALLOWED;
  const id = z.uuid().safeParse(sellerId);
  const next = z.enum(["pending", "verified", "rejected", "suspended"]).safeParse(status);
  if (!id.success || !next.success) return { ok: false, message: "Something went wrong. Reload and try again." };

  const result = await asBackend<{ update_sellers: { returning: { name: string; user_id: string }[] } }>(
    `mutation($id: uuid!, $status: String!, $at: timestamptz) { update_sellers(where: { id: { _eq: $id } }, _set: { verification_status: $status, verified_at: $at }) { returning { name user_id } } }`,
    { id: id.data, status: next.data, at: next.data === "verified" ? new Date().toISOString() : null },
  );
  const seller = result.update_sellers.returning[0];
  if (!seller) return { ok: false, message: "That seller could not be found." };

  // A suspended seller's live listings are held for review rather than left on sale.
  if (next.data === "suspended") {
    await asBackend(
      `mutation($id: uuid!) { update_listings(where: { seller_id: { _eq: $id }, status: { _eq: "active" } }, _set: { status: "flagged", flag_reason: "The seller was suspended" }) { affected_rows } }`,
      { id: id.data },
    );
  }
  await audit(session, sellerActions[next.data], seller.name, "Sellers");
  if (next.data === "verified" || next.data === "rejected") notifyAccountDecision(seller.user_id, "seller", next.data === "verified");
  return { ok: true };
};

/* ---------- Users ---------- */

export const listUsersForAdmin = async (session: Session): Promise<AdminUserRow[]> => {
  if (!isAdmin(session)) return [];
  const data = await asBackend<{
    users: { id: string; full_name: string; email: string; role: UserRoleName; status: UserState; created_at: string; last_active_at: string | null; orders_aggregate: { aggregate: { count: number } }; sellers: { id: string }[] }[];
  }>(
    `{ users(order_by: { created_at: desc }) { id full_name email role status created_at last_active_at orders_aggregate { aggregate { count } } sellers(limit: 1) { id } } }`,
  );
  return data.users.map((u) => ({
    id: u.id, name: u.full_name, email: u.email, role: u.role, status: u.status, joined: u.created_at, lastActive: u.last_active_at, orders: u.orders_aggregate.aggregate.count, sellerId: u.sellers[0]?.id,
  }));
};

const userActions: Record<UserState, string> = { active: "Reactivated user", pending: "Reopened account application", suspended: "Suspended user", rejected: "Rejected account" };

export const setUserStatus = async (session: Session | null, userId: unknown, status: unknown): Promise<AdminActionResult> => {
  if (!isAdmin(session)) return NOT_ALLOWED;
  const id = z.uuid().safeParse(userId);
  const next = z.enum(["active", "pending", "suspended", "rejected"]).safeParse(status);
  if (!id.success || !next.success) return { ok: false, message: "Something went wrong. Reload and try again." };
  if (id.data === session.userId) return { ok: false, message: "You can't change your own account." };

  const result = await asBackend<{ update_users: { returning: { full_name: string }[] } }>(
    `mutation($id: uuid!, $status: String!) { update_users(where: { id: { _eq: $id }, role: { _neq: "admin" } }, _set: { status: $status }) { returning { full_name } } }`,
    { id: id.data, status: next.data },
  );
  const user = result.update_users.returning[0];
  if (!user) return { ok: false, message: "That account could not be changed. Other admins can't be changed here." };
  await audit(session, userActions[next.data], user.full_name, "Users");
  return { ok: true };
};

/* ---------- Listings ---------- */

const typeLabelOf = (l: { purpose: string; listing_type: string }): AdminListingRow["typeLabel"] =>
  l.purpose === "adoption" ? "Adoption" : l.listing_type === "batch" ? "Batch" : l.listing_type === "upcoming" ? "Upcoming" : "For sale";

export const listListingsForAdmin = async (session: Session): Promise<AdminListingRow[]> => {
  if (!isAdmin(session)) return [];
  const data = await asBackend<{
    listings: { id: string; title: string; purpose: string; listing_type: string; unit_price: number | null; status: ListingState; flag_reason: string | null; created_at: string; seller: { name: string }; category: { category_group: "pet" | "farm" } }[];
  }>(
    `{ listings(order_by: { created_at: desc }) { id title purpose listing_type unit_price status flag_reason created_at seller { name } category { category_group } } }`,
  );
  return data.listings.map((l) => ({
    id: l.id, title: l.title, typeLabel: typeLabelOf(l), isPet: l.category.category_group === "pet", seller: l.seller.name,
    price: l.unit_price == null ? "Free adoption" : formatMoney(Number(l.unit_price)), submitted: l.created_at, status: l.status,
    flag: l.flag_reason ?? undefined, href: l.category.category_group === "pet" ? `/pets/${l.id}` : `/farm/${l.id}`,
  }));
};

const listingActions: Record<string, string> = { active: "Approved listing", flagged: "Flagged listing", removed: "Removed listing", pending_review: "Reopened listing" };

export const setListingStatus = async (session: Session | null, listingId: unknown, status: unknown, reason?: string): Promise<AdminActionResult> => {
  if (!isAdmin(session)) return NOT_ALLOWED;
  const id = z.uuid().safeParse(listingId);
  const next = z.enum(["active", "flagged", "removed", "pending_review"]).safeParse(status);
  if (!id.success || !next.success) return { ok: false, message: "Something went wrong. Reload and try again." };

  const result = await asBackend<{ update_listings: { returning: { title: string }[] } }>(
    `mutation($id: uuid!, $status: String!, $reason: String) {
      update_listings(where: { id: { _eq: $id }, status: { _neq: "sold" } }, _set: { status: $status, flag_reason: $reason }) { returning { title } }
    }`,
    { id: id.data, status: next.data, reason: next.data === "flagged" ? (reason?.slice(0, 200) || "Flagged by an admin") : null },
  );
  const listing = result.update_listings.returning[0];
  if (!listing) return { ok: false, message: "That listing could not be changed. Sold listings are kept as they are." };
  await audit(session, listingActions[next.data], listing.title, "Listings");
  return { ok: true };
};

/* ---------- Health records ---------- */

const recordState = (s: string): RecordState => (s === "verified" ? "Verified" : s === "rejected" ? "Rejected" : "Pending");
const recordKind: Record<string, string> = { vaccination: "Vaccination", treatment: "Treatment", check_up: "Check-up", procedure: "Procedure", medication: "Medication" };

export const listRecordsForAdmin = async (session: Session): Promise<AdminRecordRow[]> => {
  if (!isAdmin(session)) return [];
  const animal = `animal { public_id name owner_user { full_name } owner_seller { name } }`;
  const data = await asBackend<{
    animal_records: { id: string; record_type: string; summary: string; vaccine_name: string | null; recorded_by_name: string; record_date: string; verification_status: string; animal: AnimalRef }[];
    health_certificates: { id: string; title: string; issued_by: string; issued_on: string; verification_status: string; animal: AnimalRef }[];
  }>(
    `{ animal_records(where: { record_type: { _in: ${JSON.stringify(REVIEWED_RECORDS)} } }, order_by: { record_date: desc }, limit: 400) {
        id record_type summary vaccine_name recorded_by_name record_date verification_status ${animal} }
       health_certificates(order_by: { issued_on: desc }, limit: 200) { id title issued_by issued_on verification_status ${animal} } }`,
  );
  const ownerOf = (a: AnimalRef) => a.owner_user?.full_name ?? a.owner_seller?.name ?? "Unknown";
  return [
    ...data.animal_records.map((r): AdminRecordRow => ({
      source: "record", id: r.id, title: r.vaccine_name ?? r.summary, kindLabel: recordKind[r.record_type] ?? "Record", animalId: r.animal.public_id, animalName: r.animal.name,
      owner: ownerOf(r.animal), issuer: r.recorded_by_name, submitted: r.record_date, status: recordState(r.verification_status),
    })),
    ...data.health_certificates.map((c): AdminRecordRow => ({
      source: "certificate", id: c.id, title: c.title, kindLabel: "Certificate", animalId: c.animal.public_id, animalName: c.animal.name,
      owner: ownerOf(c.animal), issuer: c.issued_by, submitted: c.issued_on, status: recordState(c.verification_status),
    })),
  ];
};

interface AnimalRef { public_id: string; name: string; owner_user: { full_name: string } | null; owner_seller: { name: string } | null }

export const setRecordVerification = async (session: Session | null, source: unknown, recordId: unknown, status: unknown): Promise<AdminActionResult> => {
  if (!isAdmin(session)) return NOT_ALLOWED;
  const id = z.uuid().safeParse(recordId);
  const kind = z.enum(["record", "certificate"]).safeParse(source);
  const next = z.enum(["pending", "verified", "rejected"]).safeParse(status);
  if (!id.success || !kind.success || !next.success) return { ok: false, message: "Something went wrong. Reload and try again." };

  const table = kind.data === "record" ? "animal_records" : "health_certificates";
  const title = kind.data === "record" ? "summary" : "title";
  const result = await asBackend<Record<string, { returning: Record<string, string>[] }>>(
    `mutation($id: uuid!, $status: String!) { update_${table}(where: { id: { _eq: $id } }, _set: { verification_status: $status }) { returning { ${title} } } }`,
    { id: id.data, status: next.data },
  );
  const row = result[`update_${table}`].returning[0];
  if (!row) return { ok: false, message: "That record could not be found." };
  const action = { verified: "Verified health record", rejected: "Rejected health record", pending: "Reopened health record" }[next.data];
  await audit(session, action, row[title], "Health records");
  return { ok: true };
};

/* ---------- Categories ---------- */

export const listCategoriesForAdmin = async (session: Session): Promise<AdminCategoryRow[]> => {
  if (!isAdmin(session)) return [];
  const data = await asBackend<{
    animal_categories: { id: string; name: string; emoji: string; category_group: "pet" | "farm"; breeds: string[] | string | null; enabled: boolean; animals_aggregate: { aggregate: { count: number } }; listings_aggregate: { aggregate: { count: number } } }[];
  }>(
    `{ animal_categories(order_by: { sort_order: asc, name: asc }) {
        id name emoji category_group breeds enabled
        animals_aggregate { aggregate { count } }
        listings_aggregate(where: { status: { _eq: "active" } }) { aggregate { count } }
    } }`,
  );
  const toList = (b: string[] | string | null): string[] => (Array.isArray(b) ? b : (b ?? "").replace(/^\{|\}$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).filter(Boolean));
  return data.animal_categories.map((c) => ({
    id: c.id, name: c.name, emoji: c.emoji, group: c.category_group, breeds: toList(c.breeds), enabled: c.enabled,
    animals: c.animals_aggregate.aggregate.count, listings: c.listings_aggregate.aggregate.count,
  }));
};

export const setCategoryEnabled = async (session: Session | null, categoryId: unknown, enabled: unknown): Promise<AdminActionResult> => {
  if (!isAdmin(session)) return NOT_ALLOWED;
  const id = z.uuid().safeParse(categoryId);
  if (!id.success || typeof enabled !== "boolean") return { ok: false, message: "Something went wrong. Reload and try again." };
  const result = await asBackend<{ update_animal_categories: { returning: { name: string }[] } }>(
    `mutation($id: uuid!, $enabled: Boolean!) { update_animal_categories(where: { id: { _eq: $id } }, _set: { enabled: $enabled }) { returning { name } } }`,
    { id: id.data, enabled },
  );
  const category = result.update_animal_categories.returning[0];
  if (!category) return { ok: false, message: "That category could not be found." };
  await audit(session, enabled ? "Enabled category" : "Disabled category", category.name, "Categories");
  return { ok: true };
};

/* ---------- Overview numbers ---------- */

const orderGroup = (status: string): OrderGroup =>
  status === "requested" || status === "reserved" ? "Requested" : status === "delivered" ? "Completed" : status === "cancelled" || status === "declined" || status === "expired" ? "Cancelled" : "In progress";

const emptyGroups = (): Record<OrderGroup, number> => ({ Requested: 0, "In progress": 0, Completed: 0, Cancelled: 0 });

export const getAdminStats = async (session: Session): Promise<AdminStats> => {
  const empty: AdminStats = { users: 0, joinedThisMonth: 0, liveListings: 0, months: [], sellerFeePct: 5, categories: [], orders: { pets: emptyGroups(), farm: emptyGroups() } };
  if (!isAdmin(session)) return empty;

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const [data, categories, settings] = await Promise.all([
    asBackend<{
      users: { aggregate: { count: number } };
      joined: { aggregate: { count: number } };
      live: { aggregate: { count: number } };
      orders: { total_amount: number; status: string; created_at: string; listing: { category: { category_group: "pet" | "farm" } } }[];
    }>(
      `query($since: timestamptz!, $month: timestamptz!) {
        users: users_aggregate { aggregate { count } }
        joined: users_aggregate(where: { created_at: { _gte: $month } }) { aggregate { count } }
        live: listings_aggregate(where: { status: { _eq: "active" } }) { aggregate { count } }
        orders(where: { created_at: { _gte: $since } }, limit: 5000) { total_amount status created_at listing { category { category_group } } }
      }`,
      { since: since.toISOString(), month: monthStart.toISOString() },
    ),
    listCategoriesForAdmin(session),
    getSettings(),
  ]);

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    return { key: `${d.getUTCFullYear()}-${d.getUTCMonth()}`, label: d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }), amount: 0 };
  });
  const orders = { pets: emptyGroups(), farm: emptyGroups() };
  for (const o of data.orders) {
    const created = new Date(o.created_at);
    const group = orderGroup(o.status);
    orders[o.listing.category.category_group === "pet" ? "pets" : "farm"][group] += 1;
    const month = months.find((m) => m.key === `${created.getUTCFullYear()}-${created.getUTCMonth()}`);
    if (month && group !== "Cancelled") month.amount += Number(o.total_amount);
  }

  return {
    users: data.users.aggregate.count,
    joinedThisMonth: data.joined.aggregate.count,
    liveListings: data.live.aggregate.count,
    months: months.map((m) => ({ label: m.label, amount: m.amount })),
    sellerFeePct: settings.sellerFeePct,
    categories: categories.filter((c) => c.listings > 0).map((c) => ({ label: c.name, value: c.listings })),
    orders,
  };
};
/* ---------- One person ---------- */

/** A person by their user ID or, for a seller, their seller ID. Returns null when nobody matches. */
export const getAdminPerson = async (session: Session, key: { userId?: string; sellerId?: string }): Promise<AdminPerson | null> => {
  if (!isAdmin(session)) return null;
  const parsed = z.uuid().safeParse(key.userId ?? key.sellerId);
  if (!parsed.success) return null;

  const where = key.sellerId ? { sellers: { id: { _eq: parsed.data } } } : { id: { _eq: parsed.data } };
  const data = await asBackend<{
    users: {
      id: string; full_name: string; email: string; phone: string | null; city: string | null; role: UserRoleName; status: UserState; created_at: string; last_active_at: string | null;
      orders_aggregate: { aggregate: { count: number } };
      vet_profile: { clinic: string; licence_number: string; district: string | null } | null;
      lookups: { aggregate: { count: number } };
      recent: { accessed_at: string; animal: { public_id: string; name: string } }[];
      sellers: { id: string; name: string; kind: string; city: string | null; district: string | null; about: string | null; verification_status: SellerState; verified_at: string | null; listings: { id: string; title: string; status: ListingState }[] }[];
      identity: { id_type: "national_id" | "passport"; id_number: string } | null;
    }[];
  }>(
    `query($where: users_bool_exp!) { users(where: $where, limit: 1) {
        id full_name email phone city role status created_at last_active_at
        orders_aggregate { aggregate { count } }
        vet_profile { clinic licence_number district }
        lookups: animal_access_log_aggregate { aggregate { count } }
        recent: animal_access_log(order_by: { accessed_at: desc }, limit: 15) { accessed_at animal { public_id name } }
        sellers(limit: 1) { id name kind city district about verification_status verified_at listings(order_by: { created_at: desc }, limit: 30) { id title status } }
    } }`,
    { where },
  );
  const u = data.users[0];
  if (!u) return null;

  const check = await asBackend<{ identity_checks: { id_type: "national_id" | "passport"; id_number: string }[] }>(
    `query($id: uuid!) { identity_checks(where: { user_id: { _eq: $id } }) { id_type id_number } }`,
    { id: u.id },
  );
  const s = u.sellers[0];
  const payout = u.role === "seller" || u.role === "veterinarian" ? await getPayoutAccount(u.id) : undefined;
  return {
    id: u.id, name: u.full_name, email: u.email, phone: u.phone, city: u.city, role: u.role, status: u.status, joined: u.created_at, lastActive: u.last_active_at,
    orders: u.orders_aggregate.aggregate.count,
    payout,
    identity: check.identity_checks[0] ? { type: check.identity_checks[0].id_type, number: check.identity_checks[0].id_number } : undefined,
    vet: u.vet_profile
      ? { clinic: u.vet_profile.clinic, licence: u.vet_profile.licence_number, district: u.vet_profile.district, lookups: u.lookups.aggregate.count, recent: u.recent.map((r) => ({ animalId: r.animal.public_id, animalName: r.animal.name, at: r.accessed_at })) }
      : undefined,
    seller: s ? { id: s.id, name: s.name, kind: s.kind, city: s.city, district: s.district, about: s.about, status: s.verification_status, verifiedAt: s.verified_at, listings: s.listings } : undefined,
  };
};