import type {
  DeliveryConfig,
  DeliveryMethod,
  DeliveryOption,
  FarmHolding,
  FarmListing,
  HealthProfile,
  QuantityChange,
  StockLevels,
  VerificationStatus,
} from "@/types/farm";

export const MAX_UPCOMING_DAYS = 90;
const DAY_MS = 86_400_000;

export const deliveryLabels: Record<DeliveryMethod, { title: string; blurb: string }> = {
  platform: { title: "eFarm delivery", blurb: "We arrange transport with a vetted carrier." },
  seller: { title: "Seller delivery", blurb: "The farm delivers to you directly." },
  pickup: { title: "Self-pickup", blurb: "Collect from the farm. Exact address shared after confirmation." },
};

export const verificationLabels: Record<VerificationStatus, string> = {
  unverified: "Not verified",
  pending: "Pending verification",
  verified: "Verified",
  rejected: "Rejected",
};

/** Whole days from today to an ISO date. Negative when it is in the past. */
export const daysUntil = (iso: string, today: string = new Date().toISOString().slice(0, 10)): number => Math.round((Date.parse(iso) - Date.parse(today)) / DAY_MS);

/** True when the ISO date is later than "now". `nowMs` defaults to the current time at call time. */
export const isFutureDate = (iso: string, nowMs: number = Date.now()): boolean => Date.parse(iso) > nowMs;

/**
 * Validates an expected hatch/birth date: it must be today or later, and no more than 90 days ahead.
 * `nowMs` is injected so callers decide what "today" is (and so this stays pure).
 */
export const validateExpectedDate = (iso: string | undefined, nowMs: number): string | null => {
  if (!iso) return "Choose the expected date";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "Enter a valid date";
  const now = new Date(nowMs);
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.round((t - todayUtc) / DAY_MS);
  if (days < 0) return "The date can't be in the past";
  if (days > MAX_UPCOMING_DAYS) return `Upcoming listings can be at most ${MAX_UPCOMING_DAYS} days ahead`;
  return null;
};

export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

/**
 * "Jan 4–11, 2027" for a window, or a single date when there is no end (or it matches the start).
 * Built from plain parts rather than Intl.formatRange, whose spacing differs between ICU versions
 * and would cause server/client hydration mismatches.
 */
export const formatDateRange = (startIso: string, endIso?: string): string => {
  if (!endIso || endIso === startIso) return formatDate(startIso);
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();
  const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  if (sameMonth) return `${monthDay.format(start)}–${end.getUTCDate()}, ${start.getUTCFullYear()}`;
  if (sameYear) return `${monthDay.format(start)} – ${monthDay.format(end)}, ${start.getUTCFullYear()}`;
  return `${formatDate(startIso)} – ${formatDate(endIso)}`;
};

export const PREFERRED_DATE_MAX_DAYS = 180;

/**
 * Validates the date a buyer would like to receive animals. It can't be in the past, can't be
 * before the seller's lead time or (for upcoming listings) before the expected date, and must be
 * within PREFERRED_DATE_MAX_DAYS. `nowMs` defaults to the current time at call time.
 */
export const validatePreferredDate = (
  iso: string | undefined,
  opts: { leadDays?: number; notBefore?: string; nowMs?: number } = {},
): string | null => {
  if (!iso) return "Choose your preferred date";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "Enter a valid date";
  const now = new Date(opts.nowMs ?? Date.now());
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const leadMs = todayUtc + (opts.leadDays ?? 0) * DAY_MS;
  const expectedMs = opts.notBefore ? Date.parse(opts.notBefore) : 0;
  if (t < todayUtc) return "The date can't be in the past";
  if (t < Math.max(leadMs, expectedMs)) {
    return expectedMs >= leadMs && opts.notBefore
      ? `They aren't expected before ${formatDate(opts.notBefore)}`
      : `The seller needs about ${opts.leadDays} day${opts.leadDays === 1 ? "" : "s"} after your order`;
  }
  if ((t - todayUtc) / DAY_MS > PREFERRED_DATE_MAX_DAYS) return `Choose a date within ${PREFERRED_DATE_MAX_DAYS} days`;
  return null;
};

export const stockTotal = (s: StockLevels): number => s.available + s.reserved + s.sold;

export const unitPriceOf = (l: FarmListing): number => (l.type === "individual" ? l.price : l.pricePerAnimal);

export const minOrderOf = (l: FarmListing): number => (l.type === "individual" ? 1 : l.minOrder);

/** The most a buyer can order right now. Never negative. */
export const maxOrderOf = (l: FarmListing): number => {
  switch (l.type) {
    case "individual":
      return l.sold ? 0 : 1;
    case "batch":
      return Math.max(0, l.stock.available);
    case "upcoming":
      return Math.max(0, l.expectedQuantity - l.preorderedQuantity);
  }
};

export const isOrderable = (l: FarmListing): boolean => maxOrderOf(l) >= minOrderOf(l);

export const enabledDelivery = (config: DeliveryConfig): DeliveryOption[] =>
  (Object.keys(config) as DeliveryMethod[]).map((m) => config[m]).filter((o) => o.enabled);

export const orderTotals = (unitPrice: number, quantity: number, deliveryFee: number) => {
  const subtotal = Math.round(unitPrice * quantity * 100) / 100;
  return { subtotal, total: Math.round((subtotal + deliveryFee) * 100) / 100 };
};

export const healthSummary = (h: HealthProfile) => {
  const records = [...h.vaccinations, ...h.certificates];
  return {
    vaccinations: h.vaccinations.length,
    total: records.length,
    verified: records.filter((r) => r.status === "verified").length,
    hasUnverified: records.some((r) => r.status !== "verified"),
  };
};

export const holdingQuantity = (h: FarmHolding): number =>
  h.quantityHistory.reduce((n, c) => n + c.change, 0);

/** Running balance after each change, oldest first. */
export const withBalances = (changes: QuantityChange[]) => {
  let balance = 0;
  return changes.map((c) => ({ ...c, balance: (balance += c.change) }));
};

export const availabilityText = (l: FarmListing): string => {
  switch (l.type) {
    case "individual":
      return l.sold ? "Sold" : "Available now";
    case "batch": {
      const left = l.stock.available;
      if (left < l.minOrder) return "Sold out";
      return `${left.toLocaleString("en-US")} available`;
    }
    case "upcoming":
      return `${l.availability === "confirmed" ? "Confirmed" : "Expected"} ${formatDateRange(l.expectedDate, l.expectedLatestDate)}`;
  }
};

export const makeDelivery = (opts: {
  platformFee?: number;
  seller?: { fee: number; areas: string[]; leadTimeDays: number };
  pickup?: boolean;
}): DeliveryConfig => {
  const platform: DeliveryOption = {
    method: "platform",
    enabled: opts.platformFee !== undefined,
    fee: opts.platformFee ?? 0,
    areas: ["Nationwide"],
    leadTimeDays: 3,
    notes: "Fee is an estimate. The final quote is confirmed before you pay.",
  };
  const seller: DeliveryOption = {
    method: "seller",
    enabled: opts.seller !== undefined,
    fee: opts.seller?.fee ?? 0,
    areas: opts.seller?.areas ?? [],
    leadTimeDays: opts.seller?.leadTimeDays ?? 2,
  };
  const pickup: DeliveryOption = {
    method: "pickup",
    enabled: opts.pickup ?? false,
    fee: 0,
    areas: [],
    leadTimeDays: 1,
  };
  return { platform, seller, pickup };
};
