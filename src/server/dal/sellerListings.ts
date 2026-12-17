import "server-only";
import { z } from "zod";
import { asBackend } from "@/server/hasura";
import { listingPhotos } from "@/server/dal/media";
import type { Session } from "@/server/session";

export type ListingStatus = "draft" | "pending_review" | "active" | "flagged" | "removed" | "sold";

export interface SellerListing {
  id: string;
  title: string;
  breed: string;
  categoryId: string;
  /** "For sale", "Adoption", "Batch" or "Upcoming". */
  typeLabel: string;
  listingType: "individual" | "batch" | "upcoming";
  price: number | null;
  minOrder: number;
  stock: { available: number; reserved: number; sold: number };
  expected?: { date: string; quantity: number; preordered: number; kind: "hatch" | "birth" | null };
  status: ListingStatus;
  flagReason?: string;
  animalId?: string;
  listedOn: string;
  orders: number;
  openOrders: number;
  photo?: string;
  /** The page buyers see. Only live listings have one. */
  publicHref?: string;
}

interface Row {
  id: string; title: string; breed: string | null; purpose: string; listing_type: SellerListing["listingType"]; unit_price: number | null; min_order: number;
  stock_available: number; stock_reserved: number; stock_sold: number; expected_kind: "hatch" | "birth" | null; expected_date: string | null; expected_quantity: number | null;
  preordered_quantity: number; status: ListingStatus; flag_reason: string | null; listed_on: string;
  category: { slug: string; category_group: "pet" | "farm" }; animal: { public_id: string } | null;
  orders: { aggregate: { count: number } }; open: { aggregate: { count: number } };
}

const fields = `
  id title breed purpose listing_type unit_price min_order stock_available stock_reserved stock_sold expected_kind expected_date expected_quantity
  preordered_quantity status flag_reason listed_on
  category { slug category_group }
  animal { public_id }
  orders: orders_aggregate { aggregate { count } }
  open: orders_aggregate(where: { status: { _eq: "requested" } }) { aggregate { count } }
`;

const typeLabel = (r: Row) => (r.purpose === "adoption" ? "Adoption" : r.listing_type === "batch" ? "Batch" : r.listing_type === "upcoming" ? "Upcoming" : "For sale");

const toListing = (r: Row, photo?: string): SellerListing => ({
  id: r.id, title: r.title, breed: r.breed ?? "", categoryId: r.category.slug, typeLabel: typeLabel(r), listingType: r.listing_type,
  price: r.unit_price == null ? null : Number(r.unit_price), minOrder: r.min_order,
  stock: { available: r.stock_available, reserved: r.stock_reserved, sold: r.stock_sold },
  expected: r.listing_type === "upcoming" && r.expected_date
    ? { date: r.expected_date, quantity: r.expected_quantity ?? 0, preordered: r.preordered_quantity, kind: r.expected_kind }
    : undefined,
  status: r.status, flagReason: r.flag_reason ?? undefined, animalId: r.animal?.public_id, listedOn: r.listed_on,
  orders: r.orders.aggregate.count, openOrders: r.open.aggregate.count, photo,
  publicHref: r.status === "active" || r.status === "sold" ? (r.category.category_group === "pet" ? `/pets/${r.id}` : `/farm/${r.id}`) : undefined,
});

const withPhotos = async (rows: Row[]): Promise<SellerListing[]> => {
  const photos = await listingPhotos(rows.map((r) => r.id));
  return rows.map((r) => toListing(r, photos.get(r.id)?.[0]));
};

/** The signed-in seller's own listings, whatever state they are in. Always filtered by the seller on the session. */
export const listMyListings = async (session: Session): Promise<SellerListing[]> => {
  if (session.role !== "seller" || !session.sellerId) return [];
  const data = await asBackend<{ listings: Row[] }>(
    `query($seller: uuid!) { listings(where: { seller_id: { _eq: $seller } }, order_by: { created_at: desc }) { ${fields} } }`,
    { seller: session.sellerId },
  );
  return withPhotos(data.listings);
};

export const getMyListing = async (session: Session, id: string): Promise<SellerListing | null> => {
  if (session.role !== "seller" || !session.sellerId || !z.uuid().safeParse(id).success) return null;
  const data = await asBackend<{ listings: Row[] }>(
    `query($seller: uuid!, $id: uuid!) { listings(where: { seller_id: { _eq: $seller }, id: { _eq: $id } }, limit: 1) { ${fields} } }`,
    { seller: session.sellerId, id },
  );
  return (await withPhotos(data.listings))[0] ?? null;
};
