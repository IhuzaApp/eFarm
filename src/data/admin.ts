import { orders as petOrders } from "@/data/dashboard";
import type { AnimalCategoryId } from "@/data/categories";
import { farmListings, farmOrders, getFarmListing } from "@/data/farm";
import { marketItems, marketType, priceOf, type MarketItem } from "@/lib/market";
import { orderTotals } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";

export const currentAdmin = { name: "Admin User", email: "admin@example.com", initials: "AU" };

/* ---------- Sellers ---------- */

export type SellerStatus = "Pending" | "Verified" | "Rejected" | "Suspended";
export type SellerKind = "Breeder" | "Shelter" | "Individual" | "Farm" | "Hatchery";

export interface AdminSeller {
  id: string;
  name: string;
  kind: SellerKind;
  city: string;
  submitted: string;
  status: SellerStatus;
  documents: string[];
  note?: string;
}

export const adminSellers: AdminSeller[] = [
  { id: "s1", name: "Golden Meadows Kennel", kind: "Breeder", city: "Kigali", submitted: "2026-12-12", status: "Pending", documents: ["Business registration", "Breeder licence", "Vet reference letter"] },
  { id: "s2", name: "Hope Animal Shelter", kind: "Shelter", city: "Huye", submitted: "2026-12-11", status: "Pending", documents: ["NGO registration", "Facility photos"] },
  { id: "s3", name: "Claire Uwimana", kind: "Individual", city: "Musanze", submitted: "2026-12-09", status: "Pending", documents: ["National ID (checked)", "Proof of address"] },
  { id: "s4", name: "Blue Water Aquafarm", kind: "Farm", city: "Kayonza", submitted: "2026-12-05", status: "Pending", documents: ["Farm registration", "Water-use permit"] },
  { id: "s5", name: "Happy Paws Breeder", kind: "Breeder", city: "Kigali", submitted: "2026-03-02", status: "Verified", documents: ["Business registration", "Breeder licence"] },
  { id: "s6", name: "Green Valley Farm", kind: "Farm", city: "Musanze", submitted: "2026-02-18", status: "Verified", documents: ["Farm registration", "Vet retainer agreement"] },
  { id: "s7", name: "Lakeside Hatchery", kind: "Hatchery", city: "Rubavu", submitted: "2026-01-20", status: "Verified", documents: ["Hatchery licence", "Biosecurity plan"] },
  { id: "s8", name: "Hillcrest Dairy", kind: "Farm", city: "Nyagatare", submitted: "2026-01-11", status: "Verified", documents: ["Farm registration", "Herd health plan"] },
  { id: "s9", name: "Rwanda Animal Rescue", kind: "Shelter", city: "Muhurura", submitted: "2025-11-30", status: "Verified", documents: ["NGO registration"] },
  { id: "s10", name: "Elite Guard Dogs", kind: "Breeder", city: "Kigali", submitted: "2025-10-14", status: "Verified", documents: ["Business registration", "Breeder licence"] },
  { id: "s11", name: "QuickPets Rwanda", kind: "Individual", city: "Kigali", submitted: "2026-09-01", status: "Suspended", documents: ["National ID (checked)"], note: "Three buyer reports about unvaccinated puppies." },
  { id: "s12", name: "Fast Farm Supplies", kind: "Farm", city: "Rwamagana", submitted: "2026-08-19", status: "Rejected", documents: ["Farm registration (expired)"], note: "Registration expired and could not be renewed." },
];

/* ---------- Listings moderation ---------- */

export type ListingModerationStatus = "Active" | "Pending review" | "Flagged" | "Removed";

export interface AdminListing {
  id: string;
  title: string;
  kind: "Pet" | "Farm";
  typeLabel: string;
  seller: string;
  price: string;
  submitted: string;
  status: ListingModerationStatus;
  flag?: string;
  href?: string;
}

const typeLabels = { sale: "For sale", adoption: "Adoption", batch: "Batch", upcoming: "Upcoming" } as const;

const sellerOf = (i: MarketItem): string => (i.kind === "pet" ? i.pet.seller.name : i.listing.farm.name);
const titleOf = (i: MarketItem): string => (i.kind === "pet" ? `${i.pet.name}, ${i.pet.breed}` : i.listing.title);
const priceTextOf = (i: MarketItem): string => {
  const p = priceOf(i);
  if (p === undefined) return "Adoption";
  return i.kind === "farm" && i.listing.type !== "individual" ? `${formatMoney(p)} each` : formatMoney(p);
};

const liveListings: AdminListing[] = marketItems.map((i, idx) => ({
  id: `${i.kind}-${i.id}`,
  title: titleOf(i),
  kind: i.kind === "pet" ? "Pet" : "Farm",
  typeLabel: typeLabels[marketType(i)],
  seller: sellerOf(i),
  price: priceTextOf(i),
  submitted: i.kind === "farm" ? i.listing.listedOn : `2026-11-${String(10 + (idx % 15)).padStart(2, "0")}`,
  status: "Active",
  href: i.kind === "pet" ? `/pets/${i.id}` : `/farm/${i.id}`,
}));

const queuedListings: AdminListing[] = [
  { id: "x1", title: "Honey, Golden Retriever", kind: "Pet", typeLabel: "For sale", seller: "Happy Paws Breeder", price: "RWF 1,100", submitted: "2026-12-13", status: "Pending review" },
  { id: "x2", title: "Snow, Persian Cat", kind: "Pet", typeLabel: "For sale", seller: "Purrfect Kittens", price: "RWF 850", submitted: "2026-12-12", status: "Pending review", flag: "Missing vaccination document" },
  { id: "x3", title: "Zeus, German Shepherd", kind: "Pet", typeLabel: "For sale", seller: "Elite Guard Dogs", price: "RWF 1,600", submitted: "2026-12-12", status: "Pending review" },
  { id: "x4", title: "New Zealand White rabbit kits", kind: "Farm", typeLabel: "Batch", seller: "Green Valley Farm", price: "RWF 12 each", submitted: "2026-12-11", status: "Pending review" },
  { id: "x5", title: "Muscovy ducklings, spring hatch", kind: "Farm", typeLabel: "Upcoming", seller: "Lakeside Hatchery", price: "RWF 2.50 each", submitted: "2026-12-10", status: "Pending review", flag: "Expected date is more than 90 days ahead" },
  { id: "x6", title: "Rex, Rottweiler", kind: "Pet", typeLabel: "For sale", seller: "QuickPets Rwanda", price: "RWF 150", submitted: "2026-12-08", status: "Flagged", flag: "Seller suspended; price far below market" },
  { id: "x7", title: "Tilapia fingerlings, bulk", kind: "Farm", typeLabel: "Batch", seller: "Blue Water Aquafarm", price: "RWF 0.10 each", submitted: "2026-12-07", status: "Flagged", flag: "No health records on file" },
];

export const adminListings: AdminListing[] = [...queuedListings, ...liveListings];

/* ---------- Health record verification ---------- */

export type HealthRecordStatus = "Pending" | "Verified" | "Rejected";

export interface AdminHealthRecord {
  id: string;
  listingTitle: string;
  farmName: string;
  kind: "Vaccination" | "Certificate";
  title: string;
  issuer: string;
  submitted: string;
  status: HealthRecordStatus;
}

const recordStatus = (s: "unverified" | "pending" | "verified" | "rejected"): HealthRecordStatus =>
  s === "verified" ? "Verified" : s === "rejected" ? "Rejected" : "Pending";

export const adminHealthRecords: AdminHealthRecord[] = farmListings.flatMap((l) => [
  ...l.health.vaccinations.map((v): AdminHealthRecord => ({
    id: v.id,
    listingTitle: l.title,
    farmName: l.farm.name,
    kind: "Vaccination",
    title: v.vaccine,
    issuer: v.vet.clinic ? `${v.vet.name}, ${v.vet.clinic}` : v.vet.name,
    submitted: l.listedOn,
    status: recordStatus(v.status),
  })),
  ...l.health.certificates.map((c): AdminHealthRecord => ({
    id: c.id,
    listingTitle: l.title,
    farmName: l.farm.name,
    kind: "Certificate",
    title: c.title,
    issuer: c.issuedBy,
    submitted: c.issuedOn,
    status: recordStatus(c.status),
  })),
]);

/* ---------- Users ---------- */

export type UserRole = "Buyer" | "Seller" | "Veterinarian" | "Admin";
export type UserStatus = "Active" | "Suspended" | "Pending" | "Rejected";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  joined: string;
  lastActive: string;
  orders: number;
}

export const adminUsers: AdminUser[] = [
  { id: "u1", name: "Admin User", email: "admin@example.com", role: "Admin", status: "Active", joined: "2025-06-01", lastActive: "2026-12-14", orders: 0 },
  { id: "u2", name: "John Smith", email: "john.smith@example.com", role: "Buyer", status: "Active", joined: "2025-11-02", lastActive: "2026-12-14", orders: 5 },
  { id: "u3", name: "Aline Mukamana", email: "aline@example.com", role: "Buyer", status: "Active", joined: "2026-02-14", lastActive: "2026-12-13", orders: 3 },
  { id: "u4", name: "Eric Ndayisaba", email: "eric@example.com", role: "Buyer", status: "Active", joined: "2026-03-29", lastActive: "2026-12-11", orders: 2 },
  { id: "u5", name: "Grace Kamanzi", email: "grace@example.com", role: "Buyer", status: "Active", joined: "2026-05-18", lastActive: "2026-12-10", orders: 1 },
  { id: "u6", name: "Happy Paws Breeder", email: "hello@happypaws.example", role: "Seller", status: "Active", joined: "2026-03-02", lastActive: "2026-12-14", orders: 41 },
  { id: "u7", name: "Green Valley Farm", email: "farm@greenvalley.example", role: "Seller", status: "Active", joined: "2026-02-18", lastActive: "2026-12-14", orders: 28 },
  { id: "u8", name: "Lakeside Hatchery", email: "orders@lakeside.example", role: "Seller", status: "Active", joined: "2026-01-20", lastActive: "2026-12-13", orders: 63 },
  { id: "u9", name: "Dr. Uwase", email: "uwase@vetclinic.example", role: "Veterinarian", status: "Active", joined: "2026-01-05", lastActive: "2026-12-12", orders: 0 },
  { id: "u10", name: "Dr. Mugisha", email: "mugisha@vetclinic.example", role: "Veterinarian", status: "Active", joined: "2026-01-09", lastActive: "2026-12-09", orders: 0 },
  { id: "u11", name: "QuickPets Rwanda", email: "info@quickpets.example", role: "Seller", status: "Suspended", joined: "2026-09-01", lastActive: "2026-12-08", orders: 7 },
  { id: "u12", name: "Patrick Habimana", email: "patrick@example.com", role: "Buyer", status: "Suspended", joined: "2026-07-22", lastActive: "2026-11-30", orders: 1 },
  { id: "u13", name: "Dr. Karemera", email: "karemera@vetclinic.example", role: "Veterinarian", status: "Pending", joined: "2026-12-11", lastActive: "2026-12-11", orders: 0 },
  { id: "u14", name: "Marie Uwera", email: "marie@example.com", role: "Buyer", status: "Pending", joined: "2026-12-13", lastActive: "2026-12-13", orders: 0 },
  { id: "u15", name: "Nyagatare Dairy Co-op", email: "coop@nyagatare.example", role: "Seller", status: "Pending", joined: "2026-12-12", lastActive: "2026-12-12", orders: 0 },
  { id: "u16", name: "Olivier Hakizimana", email: "olivier@example.com", role: "Buyer", status: "Pending", joined: "2026-12-09", lastActive: "2026-12-10", orders: 0 },
];

/** What an admin checks before approving a new account. */
export const accountChecks: Record<UserRole, string> = {
  Buyer: "Email and ID check",
  Seller: "Business verification",
  Veterinarian: "Veterinary licence check",
  Admin: "Internal",
};

/* ---------- New animal registrations ---------- */

export type RegistrationStatus = "Pending" | "Verified" | "Rejected";

/** An owner registering a pet, animal or batch on their profile. It needs checking before it shows as verified. */
export interface AdminAnimalRegistration {
  id: string;
  name: string;
  categoryId: AnimalCategoryId;
  breed: string;
  owner: string;
  identifierKind: "Microchip" | "Ear tag" | "Batch ID";
  identifier: string;
  quantity: number;
  submitted: string;
  status: RegistrationStatus;
  documents: string[];
  note?: string;
}

export const adminAnimalRegistrations: AdminAnimalRegistration[] = [
  { id: "r1", name: "Rex", categoryId: "dogs", breed: "Labrador Retriever", owner: "John Smith", identifierKind: "Microchip", identifier: "RW-990101", quantity: 1, submitted: "2026-12-13", status: "Pending", documents: ["Microchip certificate", "Vet examination"] },
  { id: "r2", name: "Mimi", categoryId: "cats", breed: "Siamese Cat", owner: "Aline Mukamana", identifierKind: "Microchip", identifier: "RW-990214", quantity: 1, submitted: "2026-12-12", status: "Pending", documents: ["Purchase receipt"], note: "Microchip number not found in the registry" },
  { id: "r3", name: "Layer flock, December", categoryId: "chickens", breed: "Isa Brown (layer)", owner: "Smith Family Farm", identifierKind: "Batch ID", identifier: "SF-IB-2026-12", quantity: 80, submitted: "2026-12-11", status: "Pending", documents: ["Purchase order", "Batch health record"] },
  { id: "r4", name: "Zuri's kids", categoryId: "goats", breed: "Small East African", owner: "John Smith", identifierKind: "Ear tag", identifier: "RW-SF-0102", quantity: 2, submitted: "2026-12-10", status: "Pending", documents: ["Birth notice"] },
  { id: "r5", name: "Tilapia pond 2", categoryId: "fish", breed: "Nile tilapia", owner: "John Smith", identifierKind: "Batch ID", identifier: "BW-NT-2026-12C", quantity: 1500, submitted: "2026-12-09", status: "Pending", documents: ["Supplier certificate"] },
  { id: "r8", name: "Unnamed stray", categoryId: "dogs", breed: "Mixed", owner: "Patrick Habimana", identifierKind: "Microchip", identifier: "RW-000000", quantity: 1, submitted: "2026-11-28", status: "Rejected", documents: [], note: "Invalid microchip number" },
];

/* ---------- Veterinarians ---------- */

export interface VetProfile {
  clinic: string;
  licence: string;
  district: string;
}

/** Extra details for users whose role is Veterinarian, keyed by user id. */
export const vetProfiles: Record<string, VetProfile> = {
  u9: { clinic: "Musanze Veterinary Clinic", licence: "RW-VET-1042", district: "Musanze" },
  u10: { clinic: "Rubavu Animal Health", licence: "RW-VET-1187", district: "Rubavu" },
  u13: { clinic: "Nyagatare Livestock Services", licence: "RW-VET-1203", district: "Nyagatare" },
};

/* ---------- Orders ---------- */

export interface AdminOrder {
  id: string;
  kind: "Pet" | "Farm";
  item: string;
  buyer: string;
  seller: string;
  quantity: number;
  total: string;
  status: string;
  date: string;
  /** Present when the order starts out under dispute. */
  dispute?: string;
}

export const adminOrders: AdminOrder[] = [
  ...petOrders.map((o): AdminOrder => ({
    id: o.id,
    kind: "Pet",
    item: `${o.petName} (${o.type.toLowerCase()})`,
    buyer: "John Smith",
    seller: o.seller,
    quantity: 1,
    total: o.amount ? formatMoney(o.amount) : "Adoption fee",
    status: o.status,
    date: o.date,
  })),
  ...farmOrders.map((o): AdminOrder => ({
    id: o.id,
    kind: "Farm",
    item: `${getFarmListing(o.listingId)?.title ?? o.listingId}${o.kind === "preorder" ? " (pre-order)" : ""}`,
    buyer: o.buyer,
    seller: getFarmListing(o.listingId)?.farm.name ?? "Unknown",
    quantity: o.quantity,
    total: formatMoney(orderTotals(o.unitPrice, o.quantity, o.deliveryFee).total),
    status: o.status,
    date: o.date,
    dispute: o.id === "FO-3028" ? "Buyer reports the animals arrived in poor condition" : undefined,
  })),
];

/* ---------- Finance ---------- */

export interface AdminPayout {
  id: string;
  seller: string;
  amount: number;
  requested: string;
  status: "Pending" | "Approved" | "Paid";
}

export const adminPayouts: AdminPayout[] = [
  { id: "PO-501", seller: "Green Valley Farm", amount: 1282.5, requested: "2026-12-13", status: "Pending" },
  { id: "PO-502", seller: "Lakeside Hatchery", amount: 2140, requested: "2026-12-12", status: "Pending" },
  { id: "PO-503", seller: "Hillcrest Dairy", amount: 960, requested: "2026-12-14", status: "Pending" },
  { id: "PO-500", seller: "Happy Paws Breeder", amount: 800, requested: "2026-12-08", status: "Paid" },
  { id: "PO-499", seller: "Elite Guard Dogs", amount: 1450, requested: "2026-12-01", status: "Paid" },
];

export const gmvByMonth = [
  { month: "Jul", amount: 12400 },
  { month: "Aug", amount: 15800 },
  { month: "Sep", amount: 14900 },
  { month: "Oct", amount: 21300 },
  { month: "Nov", amount: 24800 },
  { month: "Dec", amount: 31800 },
];

/* ---------- Audit log seed ---------- */

export interface AuditSeed {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  area: string;
}

export const auditSeed: AuditSeed[] = [
  { id: "a1", at: "2026-12-14T08:42:00Z", actor: "Admin User", action: "Verified seller", target: "Green Valley Farm", area: "Sellers" },
  { id: "a2", at: "2026-12-14T08:10:00Z", actor: "Admin User", action: "Approved listing", target: "Large White weaner piglets", area: "Listings" },
  { id: "a3", at: "2026-12-13T16:25:00Z", actor: "Admin User", action: "Verified health record", target: "Marek's disease, Cobb 500 batch", area: "Health records" },
  { id: "a4", at: "2026-12-13T11:03:00Z", actor: "System", action: "Flagged listing", target: "Tilapia fingerlings, bulk", area: "Listings" },
  { id: "a5", at: "2026-12-12T15:48:00Z", actor: "Admin User", action: "Suspended user", target: "Patrick Habimana", area: "Users" },
  { id: "a6", at: "2026-12-12T09:30:00Z", actor: "Admin User", action: "Rejected seller", target: "Fast Farm Supplies", area: "Sellers" },
  { id: "a7", at: "2026-12-11T14:12:00Z", actor: "Admin User", action: "Approved payout", target: "PO-499, Elite Guard Dogs", area: "Finance" },
  { id: "a8", at: "2026-12-10T10:05:00Z", actor: "Admin User", action: "Updated settings", target: "Maximum upcoming window set to 90 days", area: "Settings" },
];
