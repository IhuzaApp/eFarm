import type { PayoutAccount } from "@/lib/payout-account";

export type AdminActionResult = { ok: true } | { ok: false; message: string };

export type SellerState = "pending" | "verified" | "rejected" | "suspended";

export interface AdminSellerRow {
  id: string;
  name: string;
  kind: string;
  city: string;
  email: string;
  phone: string | null;
  status: SellerState;
  submitted: string;
  listings: number;
}

export type UserState = "active" | "pending" | "suspended" | "rejected";
export type UserRoleName = "buyer" | "seller" | "veterinarian" | "admin";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRoleName;
  status: UserState;
  joined: string;
  lastActive: string | null;
  orders: number;
  /** Set when this person is a seller, so the row can open the seller page. */
  sellerId?: string;
}

export type ListingState = "draft" | "pending_review" | "active" | "flagged" | "removed" | "sold";

export interface AdminListingRow {
  id: string;
  title: string;
  typeLabel: "For sale" | "Adoption" | "Batch" | "Upcoming";
  isPet: boolean;
  seller: string;
  price: string;
  submitted: string;
  status: ListingState;
  flag?: string;
  href: string;
}

export type RecordState = "Pending" | "Verified" | "Rejected";

export interface AdminRecordRow {
  /** Whether this is a line in the animal's record book or an uploaded certificate. */
  source: "record" | "certificate";
  id: string;
  title: string;
  kindLabel: string;
  animalId: string;
  animalName: string;
  owner: string;
  issuer: string;
  submitted: string;
  status: RecordState;
}

export interface AdminCategoryRow {
  id: string;
  name: string;
  emoji: string;
  group: "pet" | "farm";
  breeds: string[];
  enabled: boolean;
  animals: number;
  listings: number;
}

/** What is waiting on an admin in the areas that are not about payments. */
export interface AdminWaiting {
  sellers: number;
  users: number;
  listings: number;
  records: number;
}

export interface AuditEntry {
  id: string;
  /** ISO time. */
  at: string;
  actor: string;
  action: string;
  target: string;
  area: string;
}

export type OrderGroup = "Requested" | "In progress" | "Completed" | "Cancelled";

/** The numbers on the admin overview, all read from the database. */
export interface AdminStats {
  users: number;
  joinedThisMonth: number;
  liveListings: number;
  /** The last six months, oldest first. Orders that were cancelled or declined are not counted. */
  months: { label: string; amount: number }[];
  sellerFeePct: number;
  /** Live listings per kind of animal. */
  categories: { label: string; value: number }[];
  orders: { pets: Record<OrderGroup, number>; farm: Record<OrderGroup, number> };
}
/** One person's full page for an admin: account, role-specific details and identity files. */
export interface AdminPerson {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  role: UserRoleName;
  status: UserState;
  joined: string;
  lastActive: string | null;
  orders: number;
  identity?: { type: "national_id" | "passport"; number: string };
  payout?: PayoutAccount;
  vet?: { clinic: string; licence: string; district: string | null; lookups: number; recent: { animalId: string; animalName: string; at: string }[] };
  seller?: {
    id: string;
    name: string;
    kind: string;
    city: string | null;
    district: string | null;
    about: string | null;
    status: SellerState;
    verifiedAt: string | null;
    listings: { id: string; title: string; status: ListingState }[];
  };
}