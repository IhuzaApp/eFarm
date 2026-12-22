"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { placeOrderAction } from "@/app/actions/orders";
import AdminModal from "@/components/admin/AdminModal";
import PlaceInput from "@/components/ui/PlaceInput";
import { deliveryLabels } from "@/lib/farm";
import type { ListingDeliveryOption } from "@/lib/order-request";
import { cn, formatMoney } from "@/lib/utils";

interface Props {
  listingId: string;
  name: string;
  price: number;
  isAdoption: boolean;
  sold?: boolean;
  options: ListingDeliveryOption[];
}

/** Asks for one pet. Nothing is charged: the seller reserves it first, and then the buyer pays from My orders. */
export default function PetRequestButton({ listingId, name, price, isAdoption, sold, options }: Props) {
  const [open, setOpen] = useState(false);
  const [delivery, setDelivery] = useState<ListingDeliveryOption["method"]>(options[0]?.method ?? "pickup");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState<{ text: string; signIn?: boolean } | undefined>();
  const [placed, setPlaced] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const fee = options.find((o) => o.method === delivery)?.fee ?? 0;
  const label = isAdoption ? "Request adoption" : "Request to purchase";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    startTransition(async () => {
      const result = await placeOrderAction({ listingId, quantity: 1, delivery, district, preferredDate: "" });
      if (result.ok) setPlaced(result.orderNumber);
      else setError({ text: result.error, signIn: result.signIn });
    });
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}       disabled={options.length === 0 || sold} className="w-full rounded-full bg-primary-600 py-3.5 text-white font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
              {sold ? (isAdoption ? "Already adopted" : "Already sold") : options.length === 0 ? "Not available right now" : label}
      </button>
      <AdminModal open={open} onClose={() => !pending && setOpen(false)} title={label} description={name} size="sm">
        {placed ? (
          <div role="status" className="space-y-4">
            <p className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">
              Your request <strong>{placed}</strong> is with the seller. Nothing has been charged. When they reserve {name} for you, pay from <strong>My orders</strong> before the time shown there runs out, with MTN or Airtel Mobile Money, or a card.
            </p>
            <Link href="/dashboard/orders" className="block w-full rounded-full bg-primary-600 py-3 text-center font-semibold text-white hover:bg-primary-700">Go to my orders</Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold">How would you like to receive {name}?</legend>
              {options.map((o) => (
                <label key={o.method} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3", delivery === o.method ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="delivery" value={o.method} checked={delivery === o.method} onChange={() => setDelivery(o.method)} className="accent-primary-600" />
                    <span className="text-sm font-semibold">{deliveryLabels[o.method].title}</span>
                  </span>
                  <span className="text-sm font-semibold">{o.fee > 0 ? formatMoney(o.fee) : "Free"}</span>
                </label>
              ))}
            </fieldset>

            {delivery !== "pickup" && (
              <div>
                <label htmlFor="pet-district" className="mb-1.5 block text-sm font-semibold">Delivery place</label>
                <PlaceInput id="pet-district" autoFocus value={district} onChange={setDistrict} placeholder="Search your district or street" className="w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            )}

            <dl className="space-y-1.5 border-t border-neutral-100 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-neutral-500">{isAdoption ? "Adoption fee" : "Price"}</dt><dd className="font-semibold">{formatMoney(price)}</dd></div>
              <div className="flex justify-between"><dt className="text-neutral-500">Delivery</dt><dd className="font-semibold">{fee > 0 ? formatMoney(fee) : "Free"}</dd></div>
              <div className="flex justify-between text-base"><dt className="font-semibold">Total</dt><dd className="font-extrabold text-primary-700">{formatMoney(price + fee)}</dd></div>
            </dl>

            {error && (
              <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error.text}{" "}
                {error.signIn && <Link href={`/login?next=${encodeURIComponent(`/pets/${listingId}`)}`} className="font-semibold underline">Sign in</Link>}
              </p>
            )}

            <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">{pending ? "Sending…" : label}</button>
            <p className="text-center text-xs text-neutral-500">No payment is taken now. The seller confirms first, then you pay.</p>
          </form>
        )}
      </AdminModal>
    </>
  );
}
