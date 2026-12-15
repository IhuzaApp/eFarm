import { z } from "zod";

/** Rules and types for veterinary bookings that both the server and the screens need. No secrets live here. */

/** A visit window is never longer than four hours. */
export const MAX_VISIT_HOURS = 4;
/** The platform keeps this share of each visit fee. */
export const VET_FEE_RATE = 0.05;
/** Bookings open this many days ahead. */
export const BOOKING_WINDOW_DAYS = 60;
export const KIGALI_OFFSET = "+02:00";

export const specialties = [
  { key: "pets", label: "Pets", hint: "Dogs, cats, birds, small pets" },
  { key: "poultry", label: "Poultry", hint: "Chickens, chicks, ducks" },
  { key: "cattle", label: "Cattle", hint: "Cows" },
  { key: "goats_sheep", label: "Goats & sheep", hint: "Goats, sheep" },
  { key: "pigs", label: "Pigs", hint: "Pigs" },
  { key: "fish", label: "Fish", hint: "Fish farms and ponds" },
] as const;

export type SpecialtyKey = (typeof specialties)[number]["key"];
export const specialtyKeys = specialties.map((s) => s.key) as [SpecialtyKey, ...SpecialtyKey[]];
export const specialtyLabel = (key: string): string => specialties.find((s) => s.key === key)?.label ?? key;

export interface VetService {
  id: string;
  name: string;
  description?: string;
  fee: number;
  durationMinutes: number;
}

export interface VetListing {
  id: string;
  name: string;
  clinic: string;
  district?: string;
  city?: string;
  about?: string;
  specialties: SpecialtyKey[];
  services: VetService[];
}

export type BookingStatus = "awaiting_payment" | "requested" | "confirmed" | "completed" | "declined" | "cancelled";
export type PaymentStatus = "unpaid" | "held" | "released" | "refunded";

export const statusLabel: Record<BookingStatus, string> = {
  awaiting_payment: "Awaiting payment",
  requested: "Waiting for the vet",
  confirmed: "Confirmed",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export const paymentLabel: Record<PaymentStatus, string> = { unpaid: "Not paid", held: "Held", released: "Paid to vet", refunded: "Refunded" };

export interface Booking {
  /** Shown to people, e.g. VB-001042. */
  number: string;
  status: BookingStatus;
  payment: PaymentStatus;
  service: string;
  fee: number;
  start: string;
  durationMinutes: number;
  animalType: string;
  animalsCount: number;
  animalId?: string;
  location: string;
  phone: string;
  details?: string;
  urgent: boolean;
  failedAttempts: number;
  createdAt: string;
  /** The other side: the vet for a customer, the customer for a vet. */
  counterpart: string;
  clinic?: string;
}

export interface WalletEntry {
  id: string;
  type: "sale" | "fee" | "payout" | "refund" | "deposit";
  amount: number;
  description: string;
  counterparty?: string;
  at: string;
}

export interface VetWallet {
  balance: number;
  earned: number;
  fees: number;
  pending: number;
  entries: WalletEntry[];
}

export type BookingResult = { ok: true; number: string } | { ok: false; error: string };

export interface OwnVetProfile {
  clinic: string;
  about: string;
  specialties: SpecialtyKey[];
  services: { id: string; name: string; description?: string; fee: number; durationMinutes: number; active: boolean }[];
}

/* ---------- Validation, shared by the form and the server ---------- */

const todayInKigali = (): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kigali" }).format(new Date());
const addDays = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const bookingDateRange = () => {
  const today = todayInKigali();
  return { min: today, max: addDays(today, BOOKING_WINDOW_DAYS) };
};

/** Turns a Kigali calendar date and clock time into the moment it means. */
export const startInstant = (date: string, time: string): Date => new Date(`${date}T${time}:00${KIGALI_OFFSET}`);

export const bookingSchema = z.object({
  vetId: z.string().uuid(),
  serviceId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a day"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a start time"),
  hours: z.number().int().min(1, "Choose how long you can wait").max(MAX_VISIT_HOURS, `A visit window is at most ${MAX_VISIT_HOURS} hours`),
  animalType: z.enum(specialtyKeys, { message: "Choose the kind of animal" }),
  animalsCount: z.number({ message: "Enter how many animals" }).int("Whole animals only").min(1, "At least 1").max(5000, "That is more than we can book"),
  animalId: z.string().trim().toUpperCase().regex(/^EF-[A-Z]{3}-\d{4}$/, "An animal ID looks like EF-DOG-0201").or(z.literal("")),
  location: z.string().trim().min(5, "Add the address or a clear landmark").max(300),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a phone number the vet can call"),
  details: z.string().trim().max(1000).optional(),
  urgent: z.boolean(),
});

export type BookingInput = z.infer<typeof bookingSchema>;

/** Date and time checks that need the clock. Returns a message, or undefined when the slot is fine. */
export const slotProblem = (date: string, time: string, minLeadHours = 4): string | undefined => {
  const { min, max } = bookingDateRange();
  if (date < min) return "Choose today or a later day";
  if (date > max) return `Bookings open up to ${BOOKING_WINDOW_DAYS} days ahead`;
  if (startInstant(date, time).getTime() < Date.now() + minLeadHours * 3_600_000) return `Choose a start time at least ${minLeadHours} hour${minLeadHours === 1 ? "" : "s"} from now`;
  return undefined;
};

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Name the service").max(80),
  description: z.string().trim().max(240).optional(),
  fee: z.number({ message: "Enter the fee" }).min(0, "The fee cannot be negative").max(10_000_000),
  durationMinutes: z.number().int().min(15).max(240),
});

export const profileSchema = z.object({
  specialties: z.array(z.enum(specialtyKeys)).min(1, "Pick at least one speciality"),
  about: z.string().trim().max(600).optional(),
});

export const formatWhen = (iso: string, durationMinutes: number): string => {
  const start = new Date(iso);
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kigali", weekday: "short", day: "numeric", month: "short" }).format(start);
  const clock = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kigali", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return `${day}, ${clock(start)} to ${clock(new Date(start.getTime() + durationMinutes * 60_000))}`;
};
