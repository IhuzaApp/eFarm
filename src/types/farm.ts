import type { FarmCategoryId } from "@/data/farmCategories";

export type ListingType = "individual" | "batch" | "upcoming";
export type DeliveryMethod = "platform" | "seller" | "pickup";
export type ExpectedKind = "hatch" | "birth";
/** "expected" = seller's estimate; "confirmed" = seller has confirmed date and quantity. */
export type AvailabilityConfidence = "expected" | "confirmed";
export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";

export interface Farm {
  id: string;
  name: string;
  verified: boolean;
  rating: number;
  /** Approximate area only. Exact addresses are shared after an order is confirmed. */
  district: string;
  about: string;
}

export interface StockLevels {
  available: number;
  reserved: number;
  sold: number;
}

export interface Vet {
  name: string;
  clinic?: string;
}

export interface VaccinationRecord {
  id: string;
  vaccine: string;
  date: string;
  nextDue?: string;
  vet: Vet;
  /** "batch" records cover every animal in the batch. */
  scope: "animal" | "batch";
  status: VerificationStatus;
}

export interface TreatmentRecord {
  id: string;
  date: string;
  treatment: string;
  reason: string;
  vet?: Vet;
  notes?: string;
}

export interface HealthCertificate {
  id: string;
  title: string;
  issuedBy: string;
  issuedOn: string;
  fileName: string;
  status: VerificationStatus;
}

export interface HealthProfile {
  identification: { kind: "tag" | "batch"; value: string };
  vaccinations: VaccinationRecord[];
  treatments: TreatmentRecord[];
  certificates: HealthCertificate[];
}

export interface DeliveryOption {
  method: DeliveryMethod;
  enabled: boolean;
  /** Flat fee per order. 0 for free. */
  fee: number;
  areas: string[];
  leadTimeDays: number;
  notes?: string;
}

export type DeliveryConfig = Record<DeliveryMethod, DeliveryOption>;

interface FarmListingBase {
  id: string;
  title: string;
  categoryId: FarmCategoryId;
  breed: string;
  description: string;
  ageText: string;
  farm: Farm;
  images: string[];
  delivery: DeliveryConfig;
  health: HealthProfile;
  listedOn: string;
}

export interface IndividualListing extends FarmListingBase {
  type: "individual";
  price: number;
  gender: "Male" | "Female";
  purpose: string;
  sold: boolean;
}

export interface BatchListing extends FarmListingBase {
  type: "batch";
  pricePerAnimal: number;
  minOrder: number;
  stock: StockLevels;
}

export interface UpcomingListing extends FarmListingBase {
  type: "upcoming";
  kind: ExpectedKind;
  pricePerAnimal: number;
  minOrder: number;
  /** ISO date (yyyy-mm-dd). Earliest expected date. Must be within 90 days of listing. */
  expectedDate: string;
  /** Optional end of the expected window, so buyers see a range instead of a single day. */
  expectedLatestDate?: string;
  availability: AvailabilityConfidence;
  expectedQuantity: number;
  preorderedQuantity: number;
  /** Percentage of the order requested as a deposit once payments are available. */
  depositPercent: number;
}

export type FarmListing = IndividualListing | BatchListing | UpcomingListing;

export type FarmOrderStatus = "Requested" | "Reserved" | "Confirmed" | "Dispatched" | "Delivered" | "Cancelled";

export interface FarmOrder {
  id: string;
  listingId: string;
  buyer: string;
  kind: "order" | "preorder";
  quantity: number;
  unitPrice: number;
  delivery: DeliveryMethod;
  deliveryFee: number;
  status: FarmOrderStatus;
  date: string;
  depositPercent?: number;
  /** The date the buyer would like the animals. Undefined means "as soon as possible". */
  preferredDate?: string;
}

export type QuantityChangeReason = "Purchased" | "Sold" | "Mortality" | "Born / hatched" | "Transferred out" | "Adjustment";

export interface QuantityChange {
  id: string;
  date: string;
  change: number;
  reason: QuantityChangeReason;
  note?: string;
}

export interface PurchaseRecord {
  orderRef: string;
  date: string;
  quantity: number;
  unitPrice: number;
  seller: string;
  delivery: DeliveryMethod;
}

export interface OwnershipTransfer {
  party: string;
  from: string;
  to: string;
  quantity: number;
  verified: boolean;
}

export interface FarmHolding {
  id: string;
  name: string;
  categoryId: FarmCategoryId;
  breed: string;
  kind: "individual" | "batch";
  farmName: string;
  farmDistrict: string;
  acquiredOn: string;
  initialQuantity: number;
  quantityHistory: QuantityChange[];
  purchases: PurchaseRecord[];
  ownership: OwnershipTransfer[];
  health: HealthProfile;
}

export interface PendingHealthRecord {
  id: string;
  listingTitle: string;
  farmName: string;
  kind: "Vaccination" | "Certificate";
  title: string;
  submitted: string;
}

/** Records a seller is adding now. They are always submitted as "pending", never "verified". */
export interface DraftVaccination {
  id: string;
  vaccine: string;
  date: string;
  nextDue?: string;
  vetName: string;
  clinic?: string;
  scope: "animal" | "batch";
}

export interface DraftCertificate {
  id: string;
  title: string;
  fileName: string;
}

export interface DraftHealth {
  vaccinations: DraftVaccination[];
  certificates: DraftCertificate[];
}
