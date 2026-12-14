"use client";

import { useState } from "react";
import { Check, Info } from "lucide-react";
import { AvailabilityBadge } from "@/components/farm/badges";
import { PreorderMeter, StockMeter } from "@/components/farm/StockMeter";
import { MAX_UPCOMING_DAYS, validateExpectedDate } from "@/lib/farm";
import type { AvailabilityConfidence, FarmListing } from "@/types/farm";

const input = "w-full rounded-2xl border border-neutral-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

const toInt = (s: string): number => (s.trim() === "" ? NaN : Number(s));

/** Inventory and availability controls for one listing. Edits apply to this view only (demo). */
export default function StockEditor({ listing }: { listing: FarmListing }) {
  const [available, setAvailable] = useState(listing.type === "batch" ? String(listing.stock.available) : "");
  const [minOrder, setMinOrder] = useState(listing.type === "individual" ? "" : String(listing.minOrder));
  const [expectedQty, setExpectedQty] = useState(listing.type === "upcoming" ? String(listing.expectedQuantity) : "");
  const [expectedDate, setExpectedDate] = useState(listing.type === "upcoming" ? listing.expectedDate : "");
  const [latestDate, setLatestDate] = useState(listing.type === "upcoming" ? (listing.expectedLatestDate ?? "") : "");
  const [availability, setAvailability] = useState<AvailabilityConfidence>(listing.type === "upcoming" ? listing.availability : "expected");
  const [sold, setSold] = useState(listing.type === "individual" ? listing.sold : false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const reserved = listing.type === "batch" ? listing.stock.reserved : 0;
  const soldCount = listing.type === "batch" ? listing.stock.sold : 0;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};

    if (listing.type === "batch") {
      const a = toInt(available);
      const m = toInt(minOrder);
      if (!Number.isInteger(a) || a < 0) next.available = "Enter a whole number, 0 or more";
      if (!Number.isInteger(m) || m < 1) next.minOrder = "Minimum order must be at least 1";
      else if (Number.isInteger(a) && a > 0 && m > a) next.minOrder = "Minimum order can't exceed available stock";
    }
    if (listing.type === "upcoming") {
      const q = toInt(expectedQty);
      const m = toInt(minOrder);
      if (!Number.isInteger(q) || q < listing.preorderedQuantity) next.expectedQty = `Can't be below the ${listing.preorderedQuantity} already pre-ordered`;
      if (!Number.isInteger(m) || m < 1) next.minOrder = "Minimum order must be at least 1";
      else if (Number.isInteger(q) && m > q) next.minOrder = "Minimum order can't exceed the expected quantity";
      const dateError = validateExpectedDate(expectedDate, Date.now());
      if (dateError) next.expectedDate = dateError;
      if (latestDate) {
        const start = Date.parse(expectedDate);
        const end = Date.parse(latestDate);
        if (Number.isNaN(end)) next.latestDate = "Enter a valid date";
        else if (!Number.isNaN(start) && end < start) next.latestDate = "Can't be before the expected date";
        else if (!Number.isNaN(start) && (end - start) / 86_400_000 > 30) next.latestDate = "Keep the window within 30 days";
      }
    }

    setErrors(next);
    // Demo only: the real flow saves to the inventory service and updates buyers' views.
    setSaved(Object.keys(next).length === 0);
  };

  const touch = () => setSaved(false);

  const a = toInt(available);
  const previewStock = listing.type === "batch" && Number.isInteger(a) && a >= 0 ? { available: a, reserved, sold: soldCount } : null;
  const q = toInt(expectedQty);

  return (
    <form onSubmit={save} noValidate onChange={touch} className="space-y-5">
      {listing.type === "individual" && (
        <label className="flex items-center justify-between gap-4 rounded-2xl bg-neutral-50 p-4">
          <span>
            <span className="block font-semibold">Mark as sold</span>
            <span className="block text-sm text-neutral-600">Sold animals are hidden from checkout.</span>
          </span>
          <input type="checkbox" checked={sold} onChange={(e) => { setSold(e.target.checked); setSaved(false); }} className="w-5 h-5 accent-primary-600" />
        </label>
      )}

      {listing.type === "batch" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="se-available" className="block text-sm font-semibold mb-1.5">Available stock</label>
              <input id="se-available" type="number" min={0} value={available} onChange={(e) => setAvailable(e.target.value)} aria-invalid={!!errors.available} className={input} />
              {errors.available && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.available}</p>}
            </div>
            <div>
              <label htmlFor="se-min" className="block text-sm font-semibold mb-1.5">Minimum order</label>
              <input id="se-min" type="number" min={1} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} aria-invalid={!!errors.minOrder} className={input} />
              {errors.minOrder && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.minOrder}</p>}
            </div>
            <div>
              <p className="block text-sm font-semibold mb-1.5">Reserved (from orders)</p>
              <p className="rounded-2xl bg-neutral-50 px-4 py-2.5 text-sm font-semibold">{reserved.toLocaleString("en-US")}</p>
            </div>
          </div>
          {previewStock && <StockMeter stock={previewStock} />}
        </>
      )}

      {listing.type === "upcoming" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="se-qty" className="block text-sm font-semibold mb-1.5">Expected quantity</label>
              <input id="se-qty" type="number" min={listing.preorderedQuantity} value={expectedQty} onChange={(e) => setExpectedQty(e.target.value)} aria-invalid={!!errors.expectedQty} className={input} />
              {errors.expectedQty && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.expectedQty}</p>}
            </div>
            <div>
              <label htmlFor="se-min-up" className="block text-sm font-semibold mb-1.5">Minimum order</label>
              <input id="se-min-up" type="number" min={1} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} aria-invalid={!!errors.minOrder} className={input} />
              {errors.minOrder && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.minOrder}</p>}
            </div>
            <div>
              <label htmlFor="se-date" className="block text-sm font-semibold mb-1.5">Expected date</label>
              <input id="se-date" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} aria-invalid={!!errors.expectedDate} className={input} />
              <p className="mt-1 text-xs text-neutral-500">Up to {MAX_UPCOMING_DAYS} days from today.</p>
              {errors.expectedDate && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.expectedDate}</p>}
            </div>
            <div>
              <label htmlFor="se-latest" className="block text-sm font-semibold mb-1.5">Latest possible date (optional)</label>
              <input id="se-latest" type="date" value={latestDate} onChange={(e) => setLatestDate(e.target.value)} aria-invalid={!!errors.latestDate} className={input} />
              <p className="mt-1 text-xs text-neutral-500">Shown to buyers as a window.</p>
              {errors.latestDate && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.latestDate}</p>}
            </div>
            <div>
              <label htmlFor="se-conf" className="block text-sm font-semibold mb-1.5">Availability</label>
              <select id="se-conf" value={availability} onChange={(e) => setAvailability(e.target.value as AvailabilityConfidence)} className={input}>
                <option value="expected">Expected (estimate)</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </div>
          </div>
          <PreorderMeter preordered={listing.preorderedQuantity} expected={Number.isInteger(q) && q > 0 ? q : listing.expectedQuantity} />
          <AvailabilityBadge listing={{ ...listing, availability, expectedDate, expectedLatestDate: latestDate || undefined }} />
        </>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors">Update availability</button>
        {saved && (
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary-700"><Check className="w-4 h-4" aria-hidden /> Applied in this view (demo only, not saved)</p>
        )}
      </div>
      <p className="flex gap-2 text-xs text-neutral-500"><Info className="w-4 h-4 shrink-0" aria-hidden /> Reserved stock changes when you confirm or decline orders.</p>
    </form>
  );
}
