"use client";

import { useState } from "react";
import { BadgeCheck, Check, Plus } from "lucide-react";
import { getRegistryAnimal, type RecordKind } from "@/data/registry";
import { formatDate, isFutureDate } from "@/lib/farm";
import { DEMO_OWNER, DEMO_VET, effectiveAnimal, recordKinds, sourceLabel, timelineFor, type ReleaseMap } from "@/lib/registry";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";
import { useRegistryStore } from "@/store/registry";

export type Viewer = "admin" | "vet" | "owner";

const kindStyles: Record<RecordKind, string> = {
  Treatment: "bg-rose-50 text-rose-700",
  Vaccination: "bg-emerald-50 text-emerald-700",
  "Check-up": "bg-sky-50 text-sky-700",
  Weight: "bg-amber-50 text-amber-700",
  Note: "bg-neutral-100 text-neutral-700",
  Ownership: "bg-violet-50 text-violet-700",
  Registered: "bg-neutral-100 text-neutral-700",
  Listed: "bg-neutral-100 text-neutral-700",
  Quantity: "bg-neutral-100 text-neutral-700",
};

const field = "w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

/** The history of everything recorded about an animal, with a form for vets and owners to add to it. */
export default function RecordBook({ animalId, viewer }: { animalId: string; viewer: Viewer }) {
  const escrow = useAdminStore((s) => s.escrow);
  const added = useRegistryStore((s) => s.added[animalId]);
  const addRecord = useRegistryStore((s) => s.addRecord);

  const [type, setType] = useState<RecordKind>("Note");
  const [date, setDate] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const base = getRegistryAnimal(animalId);
  if (!base) return null;

  const releases: ReleaseMap = Object.fromEntries(Object.entries(escrow).map(([id, o]) => [id, o ? { at: o.at, by: o.by } : undefined]));
  const animal = effectiveAnimal(base, releases);
  const timeline = timelineFor(animal, added);

  const canAdd = viewer === "vet" || (viewer === "owner" && animal.owner === DEMO_OWNER);
  const author = viewer === "vet" ? DEMO_VET.name : DEMO_OWNER;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    if (!date) return setError("Choose the date");
    if (isFutureDate(date)) return setError("The date can't be in the future");
    if (details.trim().length < 3) return setError("Add a few words about what happened");
    if (details.trim().length > 300) return setError("Keep it under 300 characters");
    setError("");
    // Demo only: the real flow saves the record to the animal's file through the backend.
    addRecord(animalId, { date, type, summary: details.trim(), by: author, source: viewer === "vet" ? "vet" : "owner", verified: viewer === "vet" });
    setDetails("");
    setSaved(true);
  };

  return (
    <div>
      {canAdd && (
        <form onSubmit={submit} noValidate className="mb-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
          <p className="text-sm font-semibold text-neutral-900">{viewer === "vet" ? "Add a record to this animal's file" : "Record something about this animal"}</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {viewer === "vet" ? `Saved as ${DEMO_VET.name}, licence ${DEMO_VET.licence}. The owner can see it.` : "Weights, feeding, treatments, anything you want to keep. Vets can see it when you share the animal's ID."}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[10rem_10rem_1fr]">
            <label className="text-xs font-semibold text-neutral-600">Type
              <select value={type} onChange={(e) => setType(e.target.value as RecordKind)} className={cn(field, "mt-1")}>
                {recordKinds.map((k) => <option key={k}>{k}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-neutral-600">Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={cn(field, "mt-1")} />
            </label>
            <label className="text-xs font-semibold text-neutral-600">Details
              <input value={details} onChange={(e) => setDetails(e.target.value)} placeholder={type === "Weight" ? "e.g. 31 kg" : "What happened?"} maxLength={300} className={cn(field, "mt-1")} />
            </label>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-primary-600 px-5 py-2 text-sm font-semibold text-white hover:bg-primary-700 transition-colors"><Plus className="h-4 w-4" aria-hidden /> Add record</button>
            {saved && <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-primary-700"><Check className="h-4 w-4" aria-hidden /> Added to the file (demo only, not saved)</p>}
          </div>
        </form>
      )}

      {viewer === "owner" && !canAdd && <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">You don&apos;t own this animal yet. Once the payment is released to the seller, it moves to your account and you can add records.</p>}

      {timeline.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">Nothing has been recorded yet.</p>
      ) : (
        <ol className="space-y-5">
          {timeline.map((e) => (
            <li key={e.id} className="flex gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-neutral-900" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", kindStyles[e.type])}>{e.type}</span>
                  <span className="text-xs text-neutral-500">{formatDate(e.date)}</span>
                  {e.verified && <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified</span>}
                </div>
                <p className="mt-1 text-sm text-neutral-900">{e.summary}</p>
                <p className="text-xs text-neutral-500">{sourceLabel(e)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
