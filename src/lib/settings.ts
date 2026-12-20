/**
 * Every fee, percentage, time limit and fine an admin can change. The defaults are used until an admin saves something.
 * This file has no secrets and no server code, so screens and the server read the same rules. Percentages are written as plain
 * percentages (5 means 5%). Amounts are whole Rwandan francs.
 */
import { z } from "zod";

export interface PlatformSettings {
  /* Fees eFarm keeps */
  sellerFeePct: number;
  vetFeePct: number;
  /** Charged to the buyer on top of the deposit for an order. */
  buyerOrderFeePct: number;
  /** Charged to the customer instead of a percentage when they pay for a vet booking. */
  vetBookingBuyerFee: number;

  /* Fines when a buyer or customer cancels (a share of the deposit that eFarm keeps) */
  orderCancelPct: number;
  preorderCancelPct: number;
  bookingCancelPct: number;

  /* Deposits */
  depositOptions: number[];

  /* Payouts: what the gateway charges to send money out, passed on to the seller or vet */
  payoutMin: number;
  /** A mobile money payout below this amount is sent by eFarm straight away. At or above it, an admin reviews it first. */
  payoutAutoBelow: number;
  /** The most eFarm sends through a gateway in one payout. Bigger ones are sent by hand, outside eFarm. */
  payoutPlatformMax: number;
  azampayPayoutFlat: number;
  azampayPayoutPct: number;
  pawapayMtnPayoutFlat: number;
  pawapayMtnPayoutPct: number;
  pawapayAirtelPayoutFlat: number;
  pawapayAirtelPayoutPct: number;

  /* What each gateway charges eFarm to collect a payment (a share of what was collected). It comes out of the seller and vet fee. */
  azampayMtnCollectPct: number;
  azampayCardCollectPct: number;
  pawapayMtnCollectPct: number;
  pawapayAirtelCollectPct: number;

  /* Vet bookings */
  bookingMinLeadHours: number;
  /** A customer cannot cancel when the visit is this close. */
  bookingCancelLockHours: number;
  /** The same, when the booking was made for the same day. */
  bookingSameDayLockHours: number;

  /* Pre-orders */
  /** A pre-order made this many days or more before the animals are ready counts as a long one. */
  preorderLongLeadDays: number;
  /** A buyer cannot cancel a long pre-order once this many days or fewer are left. */
  preorderLongLockDays: number;
  /** The same for a short pre-order. */
  preorderShortLockDays: number;

  /* Order reservations */
  /** After a seller reserves an animal the buyer has this many hours to pay, then it is released. 0 means no limit. */
  reservationPayHours: number;
}

export const defaultSettings: PlatformSettings = {
  sellerFeePct: 5,
  vetFeePct: 5,
  buyerOrderFeePct: 0.4,
  vetBookingBuyerFee: 500,
  orderCancelPct: 5,
  preorderCancelPct: 5,
  bookingCancelPct: 5,
  depositOptions: [50, 100],
  payoutMin: 1000,
  payoutAutoBelow: 100_000,
  payoutPlatformMax: 2_000_000,
  azampayPayoutFlat: 200,
  azampayPayoutPct: 0,
  pawapayMtnPayoutFlat: 60,
  pawapayMtnPayoutPct: 1,
  pawapayAirtelPayoutFlat: 0,
  pawapayAirtelPayoutPct: 1,
  azampayMtnCollectPct: 1.5,
  azampayCardCollectPct: 3,
  pawapayMtnCollectPct: 3.1,
  pawapayAirtelCollectPct: 2.5,
  bookingMinLeadHours: 4,
  bookingCancelLockHours: 24,
  bookingSameDayLockHours: 2,
  preorderLongLeadDays: 30,
  preorderLongLockDays: 30,
  preorderShortLockDays: 3,
  reservationPayHours: 48,
};

const pct = (max: number) => z.number({ message: "Enter a number" }).min(0, `0 to ${max}`).max(max, `0 to ${max}`);
const money = z.number({ message: "Enter a number" }).int("Whole francs only").min(0, "0 or more").max(1_000_000, "Too large");
const bigMoney = z.number({ message: "Enter a number" }).int("Whole francs only").min(0, "0 or more").max(1_000_000_000, "Too large");
const hours = z.number({ message: "Enter a number" }).int("Whole hours only").min(0, "0 or more").max(720, "At most 720");
const days = z.number({ message: "Enter a number" }).int("Whole days only").min(0, "0 or more").max(365, "At most 365");

export const settingsSchema = z.object({
  sellerFeePct: pct(30),
  vetFeePct: pct(30),
  buyerOrderFeePct: pct(10),
  vetBookingBuyerFee: money,
  orderCancelPct: pct(50),
  preorderCancelPct: pct(50),
  bookingCancelPct: pct(50),
  depositOptions: z
    .array(z.number().int().min(1).max(100))
    .min(1, "Add at least one option")
    .max(4, "At most four options")
    .refine((a) => a.includes(100), "Paying in full (100) must be one of the options"),
  payoutMin: z.number({ message: "Enter a number" }).int("Whole francs only").min(100, "At least 100").max(10_000_000),
  payoutAutoBelow: bigMoney,
  payoutPlatformMax: bigMoney,
  azampayPayoutFlat: money,
  azampayPayoutPct: pct(10),
  pawapayMtnPayoutFlat: money,
  pawapayMtnPayoutPct: pct(10),
  pawapayAirtelPayoutFlat: money,
  pawapayAirtelPayoutPct: pct(10),
  azampayMtnCollectPct: pct(15),
  azampayCardCollectPct: pct(15),
  pawapayMtnCollectPct: pct(15),
  pawapayAirtelCollectPct: pct(15),
  bookingMinLeadHours: hours,
  bookingCancelLockHours: hours,
  bookingSameDayLockHours: hours,
  preorderLongLeadDays: days,
  preorderLongLockDays: days,
  preorderShortLockDays: days,
  reservationPayHours: hours,
});

/** Stored settings on top of the defaults, so a missing or invalid value never breaks a payment. */
export const withDefaults = (stored: unknown): PlatformSettings => {
  const merged = { ...defaultSettings, ...(stored && typeof stored === "object" ? (stored as Partial<PlatformSettings>) : {}) };
  const checked = settingsSchema.safeParse(merged);
  return checked.success ? checked.data : defaultSettings;
};

/* ---------- Fees worked out from the settings ---------- */

export type DepositPercent = number;

export interface FeeRule {
  flat: number;
  rate: number;
}
export type PayoutGateway = "azampay" | "pawapay";
export type PayoutNetwork = "mtn" | "airtel";

export const payoutRule = (s: PlatformSettings, gateway: PayoutGateway, network: PayoutNetwork): FeeRule => {
  if (gateway === "azampay") return { flat: s.azampayPayoutFlat, rate: s.azampayPayoutPct / 100 };
  return network === "mtn" ? { flat: s.pawapayMtnPayoutFlat, rate: s.pawapayMtnPayoutPct / 100 } : { flat: s.pawapayAirtelPayoutFlat, rate: s.pawapayAirtelPayoutPct / 100 };
};

export const feeOf = (rule: FeeRule, amount: number): number => Math.ceil(rule.flat + amount * rule.rate);
export const payoutNet = (amount: number, fee: number): number => Math.max(0, amount - fee);

export const collectionRate = (s: PlatformSettings, gateway: PayoutGateway, method: "mtn" | "airtel" | "card"): number => {
  if (gateway === "azampay") return (method === "card" ? s.azampayCardCollectPct : s.azampayMtnCollectPct) / 100;
  return (method === "airtel" ? s.pawapayAirtelCollectPct : method === "card" ? s.azampayCardCollectPct : s.pawapayMtnCollectPct) / 100;
};

/** What a gateway charged eFarm to collect a payment. */
export const gatewayCost = (s: PlatformSettings, gateway: PayoutGateway, method: "mtn" | "airtel" | "card", charged: number): number =>
  Math.round(charged * collectionRate(s, gateway, method) * 100) / 100;

export interface PaymentQuote {
  total: number;
  depositPercent: DepositPercent;
  /** Goes into the order or booking. */
  deposit: number;
  /** Paid to the seller or vet in person. */
  balance: number;
  serviceFee: number;
  /** What the buyer actually pays now. */
  charge: number;
}

export const quotePayment = (s: PlatformSettings, total: number, depositPercent: DepositPercent, purpose: "order" | "vet_booking"): PaymentQuote => {
  const deposit = Math.round((total * depositPercent) / 100);
  const serviceFee = purpose === "vet_booking" ? s.vetBookingBuyerFee : Math.round((deposit * s.buyerOrderFeePct) / 100);
  return { total, depositPercent, deposit, balance: total - deposit, serviceFee, charge: deposit + serviceFee };
};

/** What the seller receives from a released deposit. */
export const sellerNet = (s: PlatformSettings, amount: number): number => Math.round(amount * (1 - s.sellerFeePct / 100) * 100) / 100;

/* ---------- Cancellation and booking rules ---------- */

export interface CancelDecision {
  allowed: boolean;
  /** Why it is not allowed, in words for the person. */
  reason?: string;
  /** The share of the deposit eFarm keeps, and that amount. Zero when nothing has been paid. */
  pct: number;
  fee: number;
}

const DAY = 86_400_000;
const kigaliDay = (d: Date): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kigali" }).format(d);
const dayNumber = (isoDate: string): number => Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / DAY);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const keep = (deposit: number, pct: number) => Math.round((deposit * pct) / 100);

export interface OrderForCancel {
  status: "requested" | "reserved" | "confirmed" | string;
  /** The deposit held, when the order has been paid. */
  deposit?: number;
  /** Set for a pre-order: when the animals are expected and when the order was placed (both YYYY-MM-DD). */
  preorder?: { expectedDate: string; orderedOn: string };
}

export const cancelOrderDecision = (s: PlatformSettings, o: OrderForCancel, now: Date = new Date()): CancelDecision => {
  if (o.status === "requested" || o.status === "reserved") return { allowed: true, pct: 0, fee: 0 };
  if (o.status !== "confirmed") return { allowed: false, reason: "This order can no longer be cancelled.", pct: 0, fee: 0 };

  const deposit = o.deposit ?? 0;
  if (o.preorder) {
    const left = dayNumber(o.preorder.expectedDate) - dayNumber(kigaliDay(now));
    const lead = dayNumber(o.preorder.expectedDate) - dayNumber(o.preorder.orderedOn);
    const lock = lead >= s.preorderLongLeadDays ? s.preorderLongLockDays : s.preorderShortLockDays;
    if (left <= lock) return { allowed: false, reason: `A pre-order cannot be cancelled when ${plural(lock, "day")} or fewer are left before the animals are ready.`, pct: s.preorderCancelPct, fee: keep(deposit, s.preorderCancelPct) };
    return { allowed: true, pct: s.preorderCancelPct, fee: keep(deposit, s.preorderCancelPct) };
  }
  return { allowed: true, pct: s.orderCancelPct, fee: keep(deposit, s.orderCancelPct) };
};

export interface BookingForCancel {
  status: string;
  /** The deposit held, when the booking has been paid. */
  deposit?: number;
  scheduledStart: string;
  createdAt: string;
}

export const cancelBookingDecision = (s: PlatformSettings, b: BookingForCancel, now: Date = new Date()): CancelDecision => {
  if (b.status === "awaiting_payment") return { allowed: true, pct: 0, fee: 0 };
  if (b.status !== "requested" && b.status !== "confirmed") return { allowed: false, reason: "This booking can no longer be cancelled.", pct: 0, fee: 0 };

  const start = new Date(b.scheduledStart);
  const sameDay = kigaliDay(new Date(b.createdAt)) === kigaliDay(start);
  const lock = sameDay ? s.bookingSameDayLockHours : s.bookingCancelLockHours;
  const fee = keep(b.deposit ?? 0, s.bookingCancelPct);
  if ((start.getTime() - now.getTime()) / 3_600_000 <= lock) {
    return { allowed: false, reason: `A booking cannot be cancelled when the visit is ${plural(lock, "hour")} away or less${sameDay ? " (it was booked for the same day)" : ""}.`, pct: s.bookingCancelPct, fee };
  }
  return { allowed: true, pct: s.bookingCancelPct, fee };
};
