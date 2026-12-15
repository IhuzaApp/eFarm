import { z } from "zod";
import type { PlatformSettings } from "@/lib/settings";

/** What the browser and the server both need to know about paying: the methods, the input and the answers. */

export type PayMethod = "mtn" | "airtel" | "card";
export type PayPurpose = "order" | "vet_booking";
export type GatewayId = "azampay" | "pawapay";

export const gatewayNames: Record<GatewayId, string> = { azampay: "AzamPay", pawapay: "PawaPay" };

export interface PayMethodInfo {
  id: PayMethod;
  label: string;
  hint: string;
  /** False when no gateway can take this kind of payment right now. It is shown, but cannot be chosen. */
  available: boolean;
}

/** The ways to pay, with their wording. Which of them can be chosen right now is decided by the server (`PaymentOptions`). */
export const payMethods: PayMethodInfo[] = [
  { id: "mtn", label: "MTN Mobile Money", hint: "Approve the payment on your phone", available: true },
  { id: "airtel", label: "Airtel Money", hint: "Approve the payment on your phone", available: true },
  { id: "card", label: "Visa or Mastercard", hint: "Pay on a secure page. We never see your card", available: true },
];

export interface PaymentOptions {
  /** The gateway mobile money goes through right now. */
  mobileGateway: GatewayId;
  /** Methods that cannot be chosen at the moment, with the reason to show. */
  unavailable: Partial<Record<PayMethod, string>>;
  /** The fees and limits an admin has set, so the dialog shows what will be charged. The server works the amounts out again. */
  settings?: PlatformSettings;
}

/** An MTN Rwanda number (078 or 079) as digits starting with 250, or undefined. */
export const normalizeMtn = (raw: string): string | undefined => {
  const m = raw.replace(/[\s-]/g, "").match(/^(?:\+?250|0)(7[89]\d{7})$/);
  return m ? `250${m[1]}` : undefined;
};

/** An Airtel Rwanda number (072 or 073) as digits starting with 250, or undefined. */
export const normalizeAirtel = (raw: string): string | undefined => {
  const m = raw.replace(/[\s-]/g, "").match(/^(?:\+?250|0)(7[23]\d{7})$/);
  return m ? `250${m[1]}` : undefined;
};

/** Which mobile money a Rwandan number belongs to, with the number in the form the gateways want. */
export const mobileOf = (raw: string): { method: "mtn" | "airtel"; msisdn: string } | undefined => {
  const mtn = normalizeMtn(raw);
  if (mtn) return { method: "mtn", msisdn: mtn };
  const airtel = normalizeAirtel(raw);
  return airtel ? { method: "airtel", msisdn: airtel } : undefined;
};

export const MTN_ERROR = "Enter an MTN Rwanda number that starts with 078 or 079.";
export const AIRTEL_ERROR = "Enter an Airtel Rwanda number that starts with 072 or 073.";
export const MOBILE_ERROR = "Enter an MTN (078, 079) or Airtel (072, 073) Rwanda number.";

export const payInputSchema = z
  .object({
    purpose: z.enum(["order", "vet_booking"]),
    /** The order number or the booking number. */
    reference: z.string().trim().min(3).max(24),
    method: z.enum(["mtn", "airtel", "card"]),
    /** The share of the price paid now. The rest is paid in person. */
    depositPercent: z.number().int().min(1).max(100).default(100),
    phone: z.string().trim().max(20).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.method === "mtn" && !normalizeMtn(v.phone ?? "")) ctx.addIssue({ code: "custom", path: ["phone"], message: MTN_ERROR });
    if (v.method === "airtel" && !normalizeAirtel(v.phone ?? "")) ctx.addIssue({ code: "custom", path: ["phone"], message: AIRTEL_ERROR });
  });
export type PayInput = z.infer<typeof payInputSchema>;

export type StartPaymentResult =
  | { ok: true; attemptId: string }
  | { ok: false; error: string; field?: "phone" };

/** The state of one payment, in words that are safe to show. */
export interface PaymentView {
  id: string;
  method: PayMethod;
  purpose: PayPurpose;
  reference: string;
  amount: number;
  status: "pending" | "succeeded" | "failed" | "expired" | "cancelled";
  /** True once the money has been applied to the order or the booking. */
  applied: boolean;
  /** Set when the money was received but could not be applied, so it is being returned. */
  refunding: boolean;
  /** Where a card payer goes to enter their card, while the payment is still waiting. */
  checkoutUrl?: string;
  /** The page to go back to when it is done. */
  backTo: string;
  message: string;
}

export const payTitle: Record<PayPurpose, string> = { order: "Order payment", vet_booking: "Vet visit payment" };

/* ---------- Payouts ---------- */

export const payoutRequestSchema = z.object({
  amount: z.number({ message: "Enter an amount" }).int("Whole francs only").min(1, "Enter an amount").max(50_000_000, "That is more than one payout can be"),
  phone: z.string().trim().max(20),
}).superRefine((v, ctx) => {
  if (!mobileOf(v.phone)) ctx.addIssue({ code: "custom", path: ["phone"], message: MOBILE_ERROR });
});
export type PayoutRequestInput = z.infer<typeof payoutRequestSchema>;

export type PayoutRequestResult = { ok: true } | { ok: false; error: string; field?: "amount" | "phone" };
