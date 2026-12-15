"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Boxes, CalendarClock, Check, Info, PawPrint } from "lucide-react";
import { Card } from "@/components/dashboard/ui";
import DeliveryOptionsEditor from "@/components/farm/seller/DeliveryOptionsEditor";
import HealthDocsUpload, { emptyDraftHealth } from "@/components/farm/seller/HealthDocsUpload";
import { animalCategories, getAnimalCategory } from "@/data/categories";
import { MAX_UPCOMING_DAYS, formatDate, formatDateRange, makeDelivery, orderTotals, validateExpectedDate } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";
import type { DeliveryConfig, DraftHealth } from "@/types/farm";

const categoryIds = animalCategories.map((c) => c.id) as [string, ...string[]];

const optionalNumber = { setValueAs: (v: unknown) => (v === "" || v === null || v === undefined ? undefined : Number(v)) };

const schema = z
  .object({
    type: z.enum(["individual", "batch", "upcoming"]),
    title: z.string().trim().min(3, "Enter a title"),
    categoryId: z.enum(categoryIds),
    breed: z.string().trim().min(2, "Select or enter a breed"),
    ageText: z.string().trim().min(1, "Enter the age or stage"),
    description: z.string().trim().min(20, "Add at least 20 characters").max(1000, "Keep it under 1000 characters"),
    price: z.number({ message: "Enter a price" }).positive("Price must be above 0"),
    identifier: z.string().trim().optional(),
    gender: z.enum(["Male", "Female"]).optional(),
    purpose: z.string().trim().optional(),
    quantity: z.number().int("Whole animals only").positive("Must be above 0").optional(),
    minOrder: z.number().int("Whole animals only").positive("Must be at least 1").optional(),
    kind: z.enum(["hatch", "birth"]).optional(),
    availability: z.enum(["expected", "confirmed"]).optional(),
    expectedDate: z.string().optional(),
    latestDate: z.string().optional(),
    depositPercent: z.number().min(0, "0 to 100").max(100, "0 to 100").optional(),
  })
  .superRefine((v, ctx) => {
    const need = (cond: boolean, path: string, message: string) => { if (cond) ctx.addIssue({ code: "custom", path: [path], message }); };

    need(!v.identifier, "identifier", v.type === "individual" ? "Enter the animal's tag or ID" : "Enter the batch ID");
    if (v.type === "individual") {
      need(!v.gender, "gender", "Select the gender");
      return;
    }
    need(v.quantity === undefined, "quantity", v.type === "batch" ? "Enter the quantity in stock" : "Enter the expected quantity");
    need(v.minOrder === undefined, "minOrder", "Set a minimum order");
    if (v.quantity !== undefined && v.minOrder !== undefined) need(v.minOrder > v.quantity, "minOrder", "Minimum order can't exceed the quantity");
    if (v.type === "upcoming") {
      need(!v.kind, "kind", "Choose hatch or birth");
      need(!v.availability, "availability", "Choose expected or confirmed");
      const dateError = validateExpectedDate(v.expectedDate, Date.now());
      if (dateError) ctx.addIssue({ code: "custom", path: ["expectedDate"], message: dateError });
      if (v.latestDate) {
        const start = Date.parse(v.expectedDate ?? "");
        const end = Date.parse(v.latestDate);
        if (Number.isNaN(end)) ctx.addIssue({ code: "custom", path: ["latestDate"], message: "Enter a valid date" });
        else if (!Number.isNaN(start) && end < start) ctx.addIssue({ code: "custom", path: ["latestDate"], message: "The latest date can't be before the expected date" });
        else if (!Number.isNaN(start) && (end - start) / 86_400_000 > 30) ctx.addIssue({ code: "custom", path: ["latestDate"], message: "Keep the window within 30 days" });
      }
    }
  });

type Values = z.infer<typeof schema>;

const typeOptions = [
  { id: "individual", title: "Individual animal", text: "Sell one specific animal with its own records.", icon: PawPrint },
  { id: "batch", title: "Batch", text: "Sell animals in quantities, with a minimum order and tracked stock.", icon: Boxes },
  { id: "upcoming", title: "Upcoming", text: `Advertise expected hatches or births up to ${MAX_UPCOMING_DAYS} days ahead and take pre-orders.`, icon: CalendarClock },
] as const;

const input = "w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-semibold mb-1.5">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}

export default function ListingForm() {
  const { register, handleSubmit, control, reset, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { type: "batch", categoryId: "chickens", gender: undefined },
  });

  const [delivery, setDelivery] = useState<DeliveryConfig>(() => makeDelivery({ pickup: true }));
  const [health, setHealth] = useState<DraftHealth>(emptyDraftHealth);
  const [deliveryError, setDeliveryError] = useState("");
  const [result, setResult] = useState<Values | null>(null);

  const type = useWatch({ control, name: "type" });
  const categoryId = useWatch({ control, name: "categoryId" });
  const price = useWatch({ control, name: "price" });
  const quantity = useWatch({ control, name: "quantity" });
  const minOrder = useWatch({ control, name: "minOrder" });
  const expectedDate = useWatch({ control, name: "expectedDate" });
  const latestDate = useWatch({ control, name: "latestDate" });
  const kind = useWatch({ control, name: "kind" });
  const availability = useWatch({ control, name: "availability" });
  const breeds = getAnimalCategory(categoryId)?.breeds ?? [];

  const onSubmit = async (values: Values) => {
    const anyEnabled = Object.values(delivery).some((o) => o.enabled);
    if (!anyEnabled) return setDeliveryError("Offer at least one delivery or pickup method.");
    setDeliveryError("");
    // Demo only: the real flow sends the listing to the backend, where an admin reviews it before it goes live.
    setResult(values);
  };

  if (result) {
    const pending = health.vaccinations.length + health.certificates.length;
    return (
      <div className="space-y-6" role="status">
        <Card>
          <span className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center"><Check className="w-6 h-6" aria-hidden /></span>
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight">Listing details look good</h2>
          <p className="mt-3 flex gap-2 rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-sm">
            <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
            <span><strong>Demo only.</strong> Nothing was saved or published. In production this listing would be sent for eFarm support team review before buyers can see it.</span>
          </p>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2 text-sm">
            <div className="rounded-2xl bg-neutral-50 p-3"><dt className="text-neutral-500">Title</dt><dd className="font-semibold">{result.title}</dd></div>
            <div className="rounded-2xl bg-neutral-50 p-3"><dt className="text-neutral-500">Type</dt><dd className="font-semibold capitalize">{result.type}</dd></div>
            <div className="rounded-2xl bg-neutral-50 p-3"><dt className="text-neutral-500">Price</dt><dd className="font-semibold">{formatMoney(result.price)}{result.type !== "individual" && " per animal"}</dd></div>
            {result.quantity !== undefined && <div className="rounded-2xl bg-neutral-50 p-3"><dt className="text-neutral-500">{result.type === "upcoming" ? "Expected quantity" : "Stock"}</dt><dd className="font-semibold">{result.quantity.toLocaleString("en-US")} (min order {result.minOrder})</dd></div>}
            {result.type === "upcoming" && result.expectedDate && <div className="rounded-2xl bg-neutral-50 p-3 sm:col-span-2"><dt className="text-neutral-500">When buyers can expect it</dt><dd className="font-semibold">{result.availability === "confirmed" ? "Confirmed" : "Expected"} {formatDateRange(result.expectedDate, result.latestDate || undefined)}</dd></div>}
            <div className="rounded-2xl bg-neutral-50 p-3"><dt className="text-neutral-500">Health records</dt><dd className="font-semibold">{pending} submitted, all pending verification</dd></div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => { setResult(null); reset(); setHealth(emptyDraftHealth); }} className="rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors">Create another</button>
            <Link href="/seller/listings" className="rounded-full border border-neutral-200 px-6 py-2.5 font-semibold hover:bg-neutral-50 transition-colors">Back to listings</Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <Card title="Listing type">
        <div role="radiogroup" aria-label="Listing type" className="grid gap-3 sm:grid-cols-3">
          {typeOptions.map(({ id, title, text, icon: Icon }) => (
            <label key={id} className={cn("cursor-pointer rounded-2xl border p-4 transition-colors", type === id ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
              <input type="radio" value={id} className="sr-only" {...register("type")} />
              <Icon className="w-6 h-6 text-primary-600" aria-hidden />
              <p className="mt-2 font-semibold">{title}</p>
              <p className="text-xs text-neutral-600 mt-0.5">{text}</p>
            </label>
          ))}
        </div>
      </Card>

      <Card title="Animal details">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Listing title" htmlFor="title" error={errors.title?.message}><input id="title" className={input} placeholder="e.g. Isa Brown layer pullets, 16 weeks" {...register("title")} /></Field></div>
          <Field label="Animal category" htmlFor="categoryId" error={errors.categoryId?.message}>
            <select id="categoryId" className={input} {...register("categoryId")}>
              {animalCategories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
            </select>
          </Field>
          <Field label="Breed" htmlFor="breed" error={errors.breed?.message}>
            <input id="breed" list="breed-options" className={input} {...register("breed")} />
            <datalist id="breed-options">{breeds.map((b) => <option key={b} value={b} />)}</datalist>
          </Field>
          <Field label="Age or stage" htmlFor="ageText" error={errors.ageText?.message}><input id="ageText" className={input} placeholder="e.g. Day-old, 16 weeks, 2 years" {...register("ageText")} /></Field>
          <Field label={type === "individual" ? "Animal tag / ID" : "Batch ID"} htmlFor="identifier" error={errors.identifier?.message} hint="Used to link health records and ownership transfers.">
            <input id="identifier" className={input} {...register("identifier")} />
          </Field>
          {type === "individual" && (
            <>
              <Field label="Gender" htmlFor="gender" error={errors.gender?.message}>
                <select id="gender" className={input} defaultValue="" {...register("gender")}>
                  <option value="" disabled>Select…</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </Field>
              <Field label="Purpose (optional)" htmlFor="purpose"><input id="purpose" className={input} placeholder="e.g. Dairy, breeding, meat" {...register("purpose")} /></Field>
            </>
          )}
          <div className="sm:col-span-2">
            <Field label="Description" htmlFor="description" error={errors.description?.message}><textarea id="description" rows={4} className={input} {...register("description")} /></Field>
          </div>
        </div>
      </Card>

      <Card title={type === "individual" ? "Price" : "Pricing, quantity & availability"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === "individual" ? "Price (RWF)" : "Price per animal (RWF)"} htmlFor="price" error={errors.price?.message}>
            <input id="price" type="number" step="0.01" min={0} inputMode="decimal" className={input} {...register("price", { valueAsNumber: true })} />
          </Field>

          {type !== "individual" && (
            <>
              <Field label={type === "batch" ? "Quantity in stock" : "Expected quantity"} htmlFor="quantity" error={errors.quantity?.message}>
                <input id="quantity" type="number" min={1} className={input} {...register("quantity", optionalNumber)} />
              </Field>
              <Field label="Minimum order quantity" htmlFor="minOrder" error={errors.minOrder?.message} hint="Buyers can't order fewer than this.">
                <input id="minOrder" type="number" min={1} className={input} {...register("minOrder", optionalNumber)} />
              </Field>
            </>
          )}

          {type === "upcoming" && (
            <Field label="Deposit (% of order, optional)" htmlFor="depositPercent" error={errors.depositPercent?.message} hint="Collected once online payments are available.">
              <input id="depositPercent" type="number" min={0} max={100} className={input} {...register("depositPercent", optionalNumber)} />
            </Field>
          )}
        </div>

        {type !== "individual" && Number.isFinite(price) && minOrder !== undefined && (
          <p className="mt-4 text-sm text-neutral-600">
            Smallest order: {minOrder.toLocaleString("en-US")} × {formatMoney(price)} = <strong>{formatMoney(orderTotals(price, minOrder, 0).subtotal)}</strong>
            {quantity !== undefined && <> · Full {type === "batch" ? "stock" : "expected"} value: <strong>{formatMoney(orderTotals(price, quantity, 0).subtotal)}</strong></>}
          </p>
        )}
      </Card>

      {type === "upcoming" ? (
        <Card title="When to expect it">
          <p className="text-sm text-neutral-600 mb-4">
            Tell buyers when these animals will be ready. Dates up to {MAX_UPCOMING_DAYS} days ahead are allowed. Buyers can pre-order and say when they would like them.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="What is expected?" htmlFor="kind" error={errors.kind?.message}>
              <select id="kind" className={input} defaultValue="" {...register("kind")}>
                <option value="" disabled>Select…</option>
                <option value="hatch">Hatch (chicks, ducklings…)</option>
                <option value="birth">Birth (kids, lambs, piglets, calves…)</option>
              </select>
            </Field>
            <Field label="How sure are you?" htmlFor="availability" error={errors.availability?.message} hint="Mark as confirmed only when the date and quantity are certain.">
              <select id="availability" className={input} defaultValue="" {...register("availability")}>
                <option value="" disabled>Select…</option>
                <option value="expected">Expected (estimate, may change)</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </Field>
            <Field label="Expected from" htmlFor="expectedDate" error={errors.expectedDate?.message} hint="The earliest date buyers can expect them.">
              <input id="expectedDate" type="date" className={input} {...register("expectedDate")} />
            </Field>
            <Field label="Latest possible date (optional)" htmlFor="latestDate" error={errors.latestDate?.message} hint="If it could slip, add the last date. Within 30 days of the first.">
              <input id="latestDate" type="date" className={input} {...register("latestDate")} />
            </Field>
          </div>

          <div className="mt-5 rounded-2xl bg-primary-50 p-4 text-sm" aria-live="polite">
            <p className="font-semibold text-primary-800">What buyers will see</p>
            {expectedDate && !Number.isNaN(Date.parse(expectedDate)) ? (
              <p className="mt-1 text-neutral-700">
                <strong>{availability === "confirmed" ? "Confirmed" : "Expected"} {formatDateRange(expectedDate, latestDate && !Number.isNaN(Date.parse(latestDate)) ? latestDate : undefined)}</strong>
                {kind ? ` (${kind === "hatch" ? "hatch" : "birth"})` : ""}. Buyers can pre-order and choose a preferred date on or after {formatDate(expectedDate)}.
              </p>
            ) : (
              <p className="mt-1 text-neutral-600">Choose the expected date to preview it.</p>
            )}
          </div>
        </Card>
      ) : (
        <p className="rounded-2xl bg-primary-50 text-primary-800 px-4 py-3 text-sm">
          {type === "batch" ? "This batch is available to order now." : "This animal is available to order now."} Buyers can still choose a preferred collection or delivery date. To advertise animals that aren&apos;t born or hatched yet, choose <strong>Upcoming</strong> above.
        </p>
      )}

      <Card title="Delivery options">
        <p className="text-sm text-neutral-600 mb-4">Choose which methods buyers can pick at checkout.</p>
        <DeliveryOptionsEditor value={delivery} onChange={(d) => { setDelivery(d); setDeliveryError(""); }} />
        {deliveryError && <p role="alert" className="mt-3 text-sm text-rose-600">{deliveryError}</p>}
      </Card>

      <Card title="Vaccination & health documents">
        <HealthDocsUpload value={health} onChange={setHealth} />
      </Card>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={isSubmitting} className="rounded-full bg-primary-600 text-white px-8 py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">Review listing</button>
        <Link href="/seller/listings" className="text-sm font-semibold text-neutral-600 hover:text-primary-600">Cancel</Link>
      </div>
    </form>
  );
}
