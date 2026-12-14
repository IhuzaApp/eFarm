"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Card } from "@/components/dashboard/ui";

const categories = ["Vaccinations", "Vet visits", "Medications", "Allergies", "Uploaded documents"];

export default function ShareRecords({ petName }: { petName: string }) {
  const [selected, setSelected] = useState<string[]>(["Vaccinations"]);
  const [vet, setVet] = useState("");
  const [shared, setShared] = useState(false);

  const toggle = (c: string) => {
    setShared(false);
    setSelected((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));
  };

  return (
    <Card title="Share records with a veterinarian">
      <p className="text-sm text-neutral-600 mb-4">
        Choose exactly what {petName}&apos;s vet can see. Access can be revoked at any time.
      </p>
      <label htmlFor="vet-email" className="block text-sm font-semibold mb-2">Veterinarian email</label>
      <input
        id="vet-email"
        type="email"
        value={vet}
        onChange={(e) => { setVet(e.target.value); setShared(false); }}
        placeholder="vet@clinic.com"
        className="w-full rounded-2xl border border-neutral-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
      />
      <div className="mt-4 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={selected.includes(c)}
            onClick={() => toggle(c)}
            className={`rounded-full px-4 py-2 text-sm font-semibold border transition-colors ${selected.includes(c) ? "bg-primary-600 border-primary-600 text-white" : "bg-white border-neutral-200 hover:border-primary-300"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={!vet || selected.length === 0}
        onClick={() => setShared(true)}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Share2 className="w-4 h-4" /> Share selected records
      </button>
      {shared && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm font-medium text-primary-700">
          <Check className="w-4 h-4" /> Shared {selected.join(", ").toLowerCase()} with {vet} (demo only, nothing is sent yet).
        </p>
      )}
    </Card>
  );
}
