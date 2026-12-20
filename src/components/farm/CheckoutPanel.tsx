"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info, Minus, Plus } from "lucide-react";
import PlaceInput from "@/components/ui/PlaceInput";
import { placeOrderAction } from "@/app/actions/orders";
import { deliveryLabels, enabledDelivery, formatDate, formatDateRange, maxOrderOf, minOrderOf, orderTotals, unitPriceOf, validatePreferredDate } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";
import type { DeliveryMethod, FarmListing } from "@/types/farm";

const methods = ["platform", "seller", "pickup"] as const;

interface Values {
  quantity: number;
  delivery: DeliveryMethod;
  district: string;
  when: "asap" | "date";
  preferredDate: string;
}

const stepFor = (min: number) => Math.max(1, 10 ** Math.floor(Math.log10(min)));

export default function CheckoutPanel({ listing }: { listing: FarmListing }) {
  const min = minOrderOf(listing);
  const max = maxOrderOf(listing);
  const unitPrice = unitPriceOf(listing);
  const options = useMemo(() => enabledDelivery(listing.delivery), [listing.delivery]);
  const isUpcoming = listing.type === "upcoming";
  const fixedQuantity = listing.type === "individual";
  const orderable = max >= min && options.length > 0;

  const schema = useMemo(
    () =>
      z
        .object({
          quantity: z.number({ message: "Enter a quantity" }).int("Whole animals only"),
          delivery: z.enum(methods),
          district: z.string().trim(),
          when: z.enum(["asap", "date"]),
          preferredDate: z.string(),
        })
        .superRefine((v, ctx) => {
          if (v.quantity < min) ctx.addIssue({ code: "custom", path: ["quantity"], message: `Minimum order is ${min.toLocaleString("en-US")}` });
          if (v.quantity > max) ctx.addIssue({ code: "custom", path: ["quantity"], message: `Only ${max.toLocaleString("en-US")} ${isUpcoming ? "left to pre-order" : "available"}` });
          if (!options.some((o) => o.method === v.delivery)) ctx.addIssue({ code: "custom", path: ["delivery"], message: "Choose an available delivery method" });
          if (v.delivery !== "pickup" && v.district.length < 2) ctx.addIssue({ code: "custom", path: ["district"], message: "Enter your delivery district" });
          if (v.when === "date") {
            const dateError = validatePreferredDate(v.preferredDate, {
              leadDays: options.find((o) => o.method === v.delivery)?.leadTimeDays ?? 0,
              notBefore: listing.type === "upcoming" ? listing.expectedDate : undefined,
            });
            if (dateError) ctx.addIssue({ code: "custom", path: ["preferredDate"], message: dateError });
          }
        }),
    [min, max, options, isUpcoming, listing],
  );

  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { quantity: min, delivery: options[0]?.method ?? "pickup", district: "", when: "asap", preferredDate: "" },
  });

  const [submitted, setSubmitted] = useState<{ values: Values; orderNumber: string } | null>(null);
  const [serverError, setServerError] = useState<{ text: string; signIn?: boolean } | undefined>();

  const quantity = useWatch({ control, name: "quantity" });
  const delivery = useWatch({ control, name: "delivery" });
  const when = useWatch({ control, name: "when" });
  const district = useWatch({ control, name: "district" });
  const safeQuantity = Number.isFinite(quantity) ? quantity : 0;
  const selected = options.find((o) => o.method === delivery);
  const fee = selected?.fee ?? 0;
  const { subtotal, total } = orderTotals(unitPrice, safeQuantity, fee);

  const step = stepFor(min);
  const bump = (dir: 1 | -1) => {
    const next = Math.min(max, Math.max(min, (Number.isFinite(quantity) ? quantity : min) + dir * step));
    setValue("quantity", next, { shouldValidate: true });
  };

  // The server checks everything again and works out the price itself. Nothing is charged here: the buyer pays after the seller reserves.
  const onSubmit = async (values: Values) => {
    setServerError(undefined);
    const result = await placeOrderAction({
      listingId: listing.id,
      quantity: values.quantity,
      delivery: values.delivery,
      district: values.district,
      preferredDate: values.when === "date" ? values.preferredDate : "",
    });
    if (result.ok) setSubmitted({ values, orderNumber: result.orderNumber });
    else setServerError({ text: result.error, signIn: result.signIn });
  };

  if (!orderable) {
    const reason =
      options.length === 0 ? "The seller hasn't set up delivery or pickup yet."
      : listing.type === "individual" ? "This animal has been sold."
      : isUpcoming ? "All expected animals are already pre-ordered."
      : "This batch is sold out.";
    return (
      <div className="bg-white rounded-3xl p-6 shadow-soft">
        <h2 className="font-bold text-lg">Currently unavailable</h2>
        <p className="mt-1 text-sm text-neutral-600">{reason}</p>
      </div>
    );
  }

  if (submitted) {
    const { values } = submitted;
    return (
      <div className="bg-white rounded-3xl p-6 shadow-soft" role="status">
        <h2 className="font-bold text-lg">{isUpcoming ? "Pre-order request sent" : "Request sent"}</h2>
        <p className="mt-2 rounded-2xl bg-primary-50 text-primary-900 px-4 py-3 text-sm flex gap-2">
          <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
          <span>Your request <strong>{submitted.orderNumber}</strong> is with the seller. Nothing has been charged. When they reserve it for you, pay from <strong>My orders</strong> before the time shown there runs out, with MTN or Airtel Mobile Money, or a card.</span>
        </p>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-neutral-500">Quantity</dt><dd className="font-semibold">{values.quantity.toLocaleString("en-US")}</dd></div>
          <div className="flex justify-between"><dt className="text-neutral-500">Delivery</dt><dd className="font-semibold">{deliveryLabels[values.delivery].title}</dd></div>
          <div className="flex justify-between"><dt className="text-neutral-500">Wanted by</dt><dd className="font-semibold">{values.when === "date" ? formatDate(values.preferredDate) : isUpcoming ? "When available" : "As soon as possible"}</dd></div>
          <div className="flex justify-between border-t border-neutral-100 pt-2"><dt className="font-semibold">Order total</dt><dd className="font-extrabold text-primary-700">{formatMoney(total)}</dd></div>
        </dl>
        <Link href="/dashboard/orders" className="mt-4 block w-full rounded-full bg-primary-600 py-3 text-center font-semibold text-white hover:bg-primary-700 transition-colors">Go to my orders</Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="bg-white rounded-3xl p-6 shadow-soft space-y-5">
      <div>
        <p className="text-3xl font-extrabold tracking-tight">{formatMoney(unitPrice)}</p>
        <p className="text-sm text-neutral-500">{fixedQuantity ? "for this animal" : "per animal"}</p>
      </div>

      {!fixedQuantity && (
        <div>
          <label htmlFor="quantity" className="block text-sm font-semibold mb-2">Quantity</label>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => bump(-1)} aria-label="Decrease quantity" className="w-11 h-11 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50"><Minus className="w-4 h-4" /></button>
            <input
              id="quantity"
              type="number"
              inputMode="numeric"
              aria-invalid={!!errors.quantity}
              className="flex-1 min-w-0 text-center rounded-2xl border border-neutral-200 px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500"
              {...register("quantity", { valueAsNumber: true })}
            />
            <button type="button" onClick={() => bump(1)} aria-label="Increase quantity" className="w-11 h-11 rounded-full border border-neutral-200 flex items-center justify-center hover:bg-neutral-50"><Plus className="w-4 h-4" /></button>
          </div>
          <p className="mt-1.5 text-xs text-neutral-500">Minimum {min.toLocaleString("en-US")} · up to {max.toLocaleString("en-US")} {isUpcoming ? "left to pre-order" : "available"}</p>
          {errors.quantity && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.quantity.message}</p>}
        </div>
      )}

      <fieldset>
        <legend className="block text-sm font-semibold mb-2">Delivery method</legend>
        <div className="space-y-2">
          {options.map((o) => (
            <label key={o.method} className={cn("block cursor-pointer rounded-2xl border p-3 transition-colors", delivery === o.method ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
              <input type="radio" value={o.method} className="sr-only" {...register("delivery")} />
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{deliveryLabels[o.method].title}</span>
                <span className="text-sm font-semibold">{o.fee > 0 ? `${formatMoney(o.fee)}${o.method === "platform" ? " est." : ""}` : "Free"}</span>
              </span>
              <span className="block text-xs text-neutral-500 mt-0.5">{deliveryLabels[o.method].blurb}</span>
            </label>
          ))}
        </div>
        {errors.delivery && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.delivery.message}</p>}
      </fieldset>

      {delivery !== "pickup" && (
        <div>
          <label htmlFor="district" className="block text-sm font-semibold mb-2">Delivery place</label>
          <PlaceInput id="district" placeholder="Search your district or street" invalid={!!errors.district} value={district} onChange={(text) => setValue("district", text, { shouldValidate: true })} className="w-full rounded-2xl border border-neutral-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
          {errors.district && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.district.message}</p>}
          {delivery === "seller" && selected && selected.areas.length > 0 && <p className="mt-1 text-xs text-neutral-500">This farm delivers to: {selected.areas.join(", ")}</p>}
        </div>
      )}

      <fieldset>
        <legend className="block text-sm font-semibold mb-2">When would you like {fixedQuantity ? "it" : "them"}?</legend>
        <div className="space-y-2">
          <label className={cn("block cursor-pointer rounded-2xl border p-3 transition-colors", when === "asap" ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
            <input type="radio" value="asap" className="sr-only" {...register("when")} />
            <span className="block font-semibold text-sm">{isUpcoming ? "As soon as they're available" : "As soon as possible"}</span>
            <span className="block text-xs text-neutral-500 mt-0.5">
              {listing.type === "upcoming" ? `Expected ${formatDateRange(listing.expectedDate, listing.expectedLatestDate)}${listing.availability === "expected" ? " (estimate)" : ""}` : `Usually about ${selected?.leadTimeDays ?? 1} day${(selected?.leadTimeDays ?? 1) === 1 ? "" : "s"} after the seller confirms`}
            </span>
          </label>
          <label className={cn("block cursor-pointer rounded-2xl border p-3 transition-colors", when === "date" ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
            <input type="radio" value="date" className="sr-only" {...register("when")} />
            <span className="block font-semibold text-sm">On a specific date</span>
            <span className="block text-xs text-neutral-500 mt-0.5">Tell the seller when you&apos;d like to receive or collect.</span>
          </label>
        </div>
        {when === "date" && (
          <div className="mt-3">
            <label htmlFor="preferredDate" className="block text-sm font-semibold mb-1.5">Preferred date</label>
            <input
              id="preferredDate"
              type="date"
              min={listing.type === "upcoming" ? listing.expectedDate : undefined}
              aria-invalid={!!errors.preferredDate}
              className="w-full rounded-2xl border border-neutral-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              {...register("preferredDate")}
            />
            <p className="mt-1 text-xs text-neutral-500">
              {listing.type === "upcoming" ? `Not before ${formatDate(listing.expectedDate)}. ` : ""}The seller confirms whether they can meet your date.
            </p>
            {errors.preferredDate && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.preferredDate.message}</p>}
          </div>
        )}
      </fieldset>

      <dl className="space-y-2 text-sm border-t border-neutral-100 pt-4">
        <div className="flex justify-between"><dt className="text-neutral-500">{safeQuantity.toLocaleString("en-US")} × {formatMoney(unitPrice)}</dt><dd className="font-semibold">{formatMoney(subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-neutral-500">Delivery</dt><dd className="font-semibold">{fee > 0 ? formatMoney(fee) : "Free"}</dd></div>
        <div className="flex justify-between text-base pt-2 border-t border-neutral-100"><dt className="font-semibold">Order total</dt><dd className="font-extrabold text-primary-700">{formatMoney(total)}</dd></div>
      </dl>

      {isUpcoming && (
        <p className="text-xs text-neutral-500">
          {listing.availability === "confirmed" ? "The seller has confirmed this date." : "The date is an estimate and may change."} You pay once the seller reserves your animals (you will have limited time to pay), and your money is held safely until you receive them.
        </p>
      )}

      {serverError && (
        <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {serverError.text}{" "}
          {serverError.signIn && <Link href={`/login?next=${encodeURIComponent(`/farm/${listing.id}`)}`} className="font-semibold underline">Sign in</Link>}
        </p>
      )}

      <button type="submit" disabled={isSubmitting} className="w-full rounded-full bg-primary-600 text-white py-3.5 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
        {isSubmitting ? "Sending…" : isUpcoming ? "Request pre-order" : "Request to buy"}
      </button>
      <p className="text-xs text-neutral-500 text-center">No payment is taken now. The seller confirms availability first, then you pay with MTN or Airtel Mobile Money, or a card.</p>
    </form>
  );
}
