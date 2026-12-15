"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { setSafetyFlagAction } from "@/app/actions/registry";
import { formatDate } from "@/lib/farm";
import type { SafetyFlag as Flag } from "@/types/registry";

/** Only a vet sees this. They flag an animal that has been dangerous, or lift the flag once it is no longer a concern. */
export default function SafetyFlagControl({ animalId, safety }: { animalId: string; safety: Flag }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const change = (flagged: boolean) => {
    setError("");
    startTransition(async () => {
      const result = await setSafetyFlagAction(animalId, flagged, note);
      if (result.ok) {
        setNote("");
        router.refresh();
      } else {
        setError(result.reason === "invalid" ? result.message : "You can't change this animal's flag.");
      }
    });
  };

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" aria-label="Safety flag">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-neutral-900">
        {safety.flagged ? <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden /> : <ShieldCheck className="h-4 w-4 text-neutral-400" aria-hidden />} Safety flag
      </h2>
      {safety.flagged ? (
        <>
          <p className="text-sm text-neutral-700">Flagged dangerous{safety.by && ` by ${safety.by}`}{safety.on && ` on ${formatDate(safety.on)}`}. {safety.note}</p>
          <button type="button" onClick={() => change(false)} disabled={pending} className="mt-3 rounded-full border border-neutral-200 px-4 py-2.5 text-xs font-semibold hover:border-primary-300 disabled:opacity-60">
            {pending ? "Saving…" : "Remove the flag"}
          </button>
        </>
      ) : (
        <>
          <p className="text-xs text-neutral-500">Flag an animal that has attacked or bitten a person, so everyone who handles it is warned. The owner cannot remove it.</p>
          <label className="mt-3 block text-xs font-semibold text-neutral-600">What happened
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} placeholder="e.g. Bit a visitor on 12 Dec" className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400" />
          </label>
          <button type="button" onClick={() => change(true)} disabled={pending} className="mt-3 rounded-full bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
            {pending ? "Saving…" : "Flag as dangerous"}
          </button>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{error}</p>}
    </section>
  );
}
