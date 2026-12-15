import { z } from "zod";

/** What a buyer sends to ask for an animal. The price, stock and delivery fee are never taken from here: the server reads them. */

export const orderRequestSchema = z.object({
  listingId: z.string().uuid(),
  quantity: z.number({ message: "Enter a quantity" }).int("Whole animals only").min(1, "Order at least 1").max(1_000_000),
  delivery: z.enum(["platform", "seller", "pickup"]),
  district: z.string().trim().max(60, "Keep it under 60 characters"),
  /** A date the buyer would like it by, as yyyy-mm-dd. Empty means as soon as possible. */
  preferredDate: z.string().trim().max(10),
});
export type OrderRequestInput = z.infer<typeof orderRequestSchema>;

export type PlaceOrderResult =
  | { ok: true; orderNumber: string }
  | { ok: false; error: string; signIn?: boolean; field?: keyof OrderRequestInput };

export interface ListingDeliveryOption {
  method: "platform" | "seller" | "pickup";
  fee: number;
  leadTimeDays: number;
}
