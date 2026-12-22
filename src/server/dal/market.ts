import "server-only";
import { z } from "zod";
import type { PetCategory, Pet } from "@/data/mockPets";
import type { FarmCategoryId } from "@/data/farmCategories";
import type { MarketItem } from "@/lib/market";
import { asRole, publicActor } from "@/server/hasura";
import { listingPhotos } from "@/server/dal/media";
import type { DeliveryConfig, DeliveryMethod, Farm, FarmListing, HealthProfile, VerificationStatus } from "@/types/farm";

/** Marketplace listings anyone can browse. Read as the signed-out role, so the database only returns public data. */

interface RecordRow {
  id: string;
  record_type: string;
  record_date: string;
  summary: string;
  vaccine_name: string | null;
  next_due_date: string | null;
  vet_clinic: string | null;
  scope: "animal" | "batch" | null;
  details: { vet?: { name: string; clinic?: string } | null; treatment?: string; reason?: string; notes?: string } | null;
  recorded_by_name: string;
  verification_status: VerificationStatus;
}

interface ListingRow {
  id: string;
  title: string;
  breed: string | null;
  description: string | null;
  age_text: string | null;
  gender: "male" | "female" | "unknown" | null;
  purpose: "sale" | "adoption";
  listing_type: "individual" | "batch" | "upcoming";
  use_case: string | null;
  unit_price: number | null;
  min_order: number;
  stock_available: number;
  stock_reserved: number;
  stock_sold: number;
  expected_kind: "hatch" | "birth" | null;
  expected_date: string | null;
  expected_latest_date: string | null;
  availability: "expected" | "confirmed";
  expected_quantity: number | null;
  preordered_quantity: number;
  deposit_percent: number | null;
  health_status: "excellent" | "good" | "fair" | null;
  location: string | null;
  district: string | null;
  rating: number | null;
  review_count: number;
  is_featured: boolean;
  listed_on: string;
  created_at: string;
  status: string;
  seller: { id: string; name: string; verification_status: string; rating: number | null; city: string | null; district: string | null; about: string | null };
  category: { slug: string; category_group: "pet" | "farm" };
  animal: {
    public_id: string;
    identifier_kind: string | null;
    identifier_value: string | null;
    animal_records: RecordRow[];
    health_certificates: { id: string; title: string; issued_by: string; issued_on: string; file_url: string | null; verification_status: VerificationStatus }[];
  } | null;
  listing_images: { url: string }[];
  listing_delivery_options: { method: DeliveryMethod; enabled: boolean; fee: number; areas: string[] | string; lead_time_days: number; notes: string | null }[];
}

const listingFields = `
  id title breed description age_text gender purpose listing_type use_case unit_price min_order stock_available stock_reserved stock_sold
  expected_kind expected_date expected_latest_date availability expected_quantity preordered_quantity deposit_percent
  health_status location district rating review_count is_featured listed_on created_at status
  seller { id name verification_status rating city district about }
  category { slug category_group }
  animal {
    public_id identifier_kind identifier_value
    animal_records(where: { record_type: { _in: ["vaccination", "treatment"] } }, order_by: { record_date: desc }) {
      id record_type record_date summary vaccine_name next_due_date vet_clinic scope details recorded_by_name verification_status
    }
    health_certificates(order_by: { issued_on: desc }) { id title issued_by issued_on file_url verification_status }
  }
  listing_images(order_by: { position: asc }) { url }
  listing_delivery_options { method enabled fee areas lead_time_days notes }
`;

/* ---------- Mapping to the shapes the pages already use ---------- */

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Hasura can return a Postgres text[] as a list or as "{a,b}". */
const toList = (value: string[] | string): string[] =>
  Array.isArray(value) ? value : value.replace(/^\{|\}$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).filter(Boolean);

const toPet = (l: ListingRow): Pet => {
  const images = l.listing_images.map((i) => i.url);
  return {
    id: l.id,
    name: l.title,
    breed: l.breed ?? "",
    category: l.category.slug as PetCategory,
    age: l.age_text ?? "",
    gender: l.gender === "female" ? "Female" : "Male",
    price: l.unit_price ?? undefined,
    image: images[0] ?? "",
    images,
    location: l.location ?? l.seller.city ?? "",
    rating: Number(l.rating ?? l.seller.rating ?? 0),
    reviews: l.review_count,
    isAdoption: l.purpose === "adoption",
    sold: l.status === "sold",
    isFeatured: l.is_featured,
    description: l.description ?? "",
    seller: { id: l.seller.id, name: l.seller.name, verified: l.seller.verification_status === "verified", rating: Number(l.seller.rating ?? 0), location: l.seller.city ?? "" },
    vaccinations: (l.animal?.animal_records ?? []).filter((r) => r.record_type === "vaccination").map((r) => r.vaccine_name ?? r.summary),
    microchip: l.animal?.identifier_kind === "Microchip" ? (l.animal.identifier_value ?? undefined) : undefined,
    healthStatus: capitalise(l.health_status ?? "good") as Pet["healthStatus"],
  };
};

const toHealth = (l: ListingRow): HealthProfile => {
  const records = l.animal?.animal_records ?? [];
  return {
    identification: { kind: l.animal?.identifier_kind === "Batch ID" ? "batch" : "tag", value: l.animal?.identifier_value ?? "" },
    vaccinations: records
      .filter((r) => r.record_type === "vaccination")
      .map((r) => ({
        id: r.id,
        vaccine: r.vaccine_name ?? r.summary,
        date: r.record_date,
        nextDue: r.next_due_date ?? undefined,
        vet: r.details?.vet ?? { name: r.recorded_by_name, clinic: r.vet_clinic ?? undefined },
        scope: r.scope ?? "animal",
        status: r.verification_status,
      })),
    treatments: records
      .filter((r) => r.record_type === "treatment")
      .map((r) => ({
        id: r.id,
        date: r.record_date,
        treatment: r.details?.treatment ?? r.summary,
        reason: r.details?.reason ?? "",
        vet: r.details?.vet ?? undefined,
        notes: r.details?.notes ?? undefined,
      })),
    certificates: (l.animal?.health_certificates ?? []).map((c) => ({
      id: c.id, title: c.title, issuedBy: c.issued_by, issuedOn: c.issued_on, fileName: c.file_url ?? "", status: c.verification_status,
    })),
  };
};

const toDelivery = (l: ListingRow): DeliveryConfig => {
  const empty = (method: DeliveryMethod) => ({ method, enabled: false, fee: 0, areas: [] as string[], leadTimeDays: 0 });
  const config: DeliveryConfig = { platform: empty("platform"), seller: empty("seller"), pickup: empty("pickup") };
  for (const d of l.listing_delivery_options) {
    config[d.method] = { method: d.method, enabled: d.enabled, fee: Number(d.fee), areas: toList(d.areas), leadTimeDays: d.lead_time_days, notes: d.notes ?? undefined };
  }
  return config;
};

const toFarmListing = (l: ListingRow): FarmListing => {
  const farm: Farm = {
    id: l.seller.id,
    name: l.seller.name,
    verified: l.seller.verification_status === "verified",
    rating: Number(l.seller.rating ?? 0),
    district: l.seller.district ?? l.district ?? "",
    about: l.seller.about ?? "",
  };
  const base = {
    id: l.id,
    title: l.title,
    categoryId: l.category.slug as FarmCategoryId,
    breed: l.breed ?? "",
    description: l.description ?? "",
    ageText: l.age_text ?? "",
    farm,
    images: l.listing_images.map((i) => i.url),
    delivery: toDelivery(l),
    health: toHealth(l),
    listedOn: l.listed_on,
  };
  const price = Number(l.unit_price ?? 0);

  if (l.listing_type === "batch") {
    return { ...base, type: "batch", pricePerAnimal: price, minOrder: l.min_order, stock: { available: l.stock_available, reserved: l.stock_reserved, sold: l.stock_sold } };
  }
  if (l.listing_type === "upcoming") {
    return {
      ...base, type: "upcoming", kind: l.expected_kind ?? "hatch", pricePerAnimal: price, minOrder: l.min_order, expectedDate: l.expected_date ?? l.listed_on,
      expectedLatestDate: l.expected_latest_date ?? undefined, availability: l.availability, expectedQuantity: l.expected_quantity ?? 0,
      preorderedQuantity: l.preordered_quantity, depositPercent: l.deposit_percent ?? 0,
    };
  }
  return { ...base, type: "individual", price, gender: l.gender === "female" ? "Female" : "Male", purpose: l.use_case ?? "", sold: l.status === "sold" };
};

const toItem = (l: ListingRow): MarketItem =>
  l.category.category_group === "pet" ? { kind: "pet", id: l.id, pet: toPet(l), listedAt: l.created_at } : { kind: "farm", id: l.id, listing: toFarmListing(l), listedAt: l.created_at };

/* ---------- Reading ---------- */

/** Adds the photos uploaded for each listing's animal after the ones the listing already has. */
const withPhotos = async (rows: ListingRow[]): Promise<ListingRow[]> => {
  const photos = await listingPhotos(rows.map((l) => l.id));
  for (const l of rows) l.listing_images.push(...(photos.get(l.id) ?? []).map((url) => ({ url })));
  return rows;
};

/** Every listing a visitor can see, mixing pets and farm animals. */
export const getMarketItems = async (): Promise<MarketItem[]> => {
  const data = await asRole<{ listings: ListingRow[] }>(
    publicActor,
    `{ listings(order_by: [{ created_at: desc }, { title: asc }]) { ${listingFields} } }`,
  );
  // A listing in a category the admin switched off is hidden, so its category comes back empty.
  return (await withPhotos(data.listings.filter((l) => l.category && l.seller))).map(toItem);
};

/** One listing by its ID, or null when it does not exist or is not public. */
export const getMarketItem = async (id: string, kind: "pet" | "farm"): Promise<MarketItem | null> => {
  if (!z.uuid().safeParse(id).success) return null;
  const data = await asRole<{ listings_by_pk: ListingRow | null }>(
    publicActor,
    `query($id: uuid!) { listings_by_pk(id: $id) { ${listingFields} } }`,
    { id },
  );
  const row = data.listings_by_pk?.category && data.listings_by_pk.seller ? (await withPhotos([data.listings_by_pk]))[0] : null;
  const item = row ? toItem(row) : null;
  return item && item.kind === kind ? item : null;
};

/** The registry ID shown on a listing, for example EF-DOG-0001. */
export const getListingRegistryId = async (id: string): Promise<string | undefined> => {
  if (!z.uuid().safeParse(id).success) return undefined;
  const data = await asRole<{ listings_by_pk: { animal: { public_id: string } | null } | null }>(
    publicActor,
    `query($id: uuid!) { listings_by_pk(id: $id) { animal { public_id } } }`,
    { id },
  );
  return data.listings_by_pk?.animal?.public_id;
};
