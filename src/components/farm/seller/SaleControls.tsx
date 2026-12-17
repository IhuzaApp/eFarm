"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { offerForSaleAction, withdrawFromSaleAction } from "@/app/actions/registry";

interface Props {
  id: string;
  status: string;
  verification: string;
}

const button = "rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60";

/** Shows where a seller's animal is in the sale process, and what the seller can do next. */
export default function SaleControls({ id, status, verification }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");

  const run = (action: () => Promise<{ ok: true } | { ok: false; message: string }>) => {
    setError("");
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message);
      router.refresh();
    });
  };

  if (status === "not_for_sale") {
    return (
      <form
        className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl bg-neutral-50 p-3"
        onSubmit={(e) => { e.preventDefault(); run(() => offerForSaleAction(id, price)); }}
      >
        <div className="min-w-40 flex-1">
          <label htmlFor={`price-${id}`} className="mb-1 block text-xs font-semibold text-neutral-700">Price for one animal (RWF)</label>
          <input id={`price-${id}`} inputMode="numeric" autoComplete="off" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm" />
        </div>
        <button type="submit" disabled={pending} className={`${button} bg-primary-600 text-white hover:bg-primary-700`}>Offer for sale</button>
        <p className="w-full text-xs text-neutral-500">It is checked by eFarm first, then it appears in Explore.</p>
        {error && <p role="alert" className="w-full text-sm text-rose-600">{error}</p>}
      </form>
    );
  }

  if (status === "for_sale" && verification === "verified") {
    return <p className="mt-4 rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">Approved. This animal is live in Explore for buyers.</p>;
  }

  if (status === "for_sale") {
    const rejected = verification === "rejected";
    return (
      <div className={`mt-4 rounded-2xl px-4 py-3 text-sm ${rejected ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900"}`}>
        <p>{rejected ? "eFarm did not approve this animal for sale. You can take it off sale and fix it, then offer it again." : "Waiting for the eFarm team to approve it. It appears in Explore once it is approved."}</p>
        <button type="button" disabled={pending} onClick={() => run(() => withdrawFromSaleAction(id))} className={`${button} mt-2 border border-current bg-white/60`}>Take off sale</button>
        {error && <p role="alert" className="mt-2 text-rose-700">{error}</p>}
      </div>
    );
  }

  return null;
}
