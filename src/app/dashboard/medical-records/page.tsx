"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { Card, PageHeader, StatusPill } from "@/components/dashboard/ui";
import { medications, ownedPets, vaccinations, visits } from "@/data/dashboard";
import { cn } from "@/lib/utils";

export default function MedicalRecordsPage() {
  const [petId, setPetId] = useState("all");
  const match = (id: string) => petId === "all" || id === petId;
  const name = (id: string) => ownedPets.find((p) => p.id === id)?.name;

  return (
    <>
      <PageHeader
        title="Medical records"
        subtitle="Vaccinations, treatments and vet visits across all your pets."
        action={<button className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors"><Upload className="w-4 h-4" /> Upload document</button>}
      />

      <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Pet">
        {[{ id: "all", name: "All pets", emoji: "🐾" }, ...ownedPets].map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={petId === p.id}
            onClick={() => setPetId(p.id)}
            className={cn("rounded-full px-5 py-2.5 text-sm font-semibold border transition-colors", petId === p.id ? "bg-primary-600 border-primary-600 text-white" : "bg-white border-neutral-200 hover:border-primary-300")}
          >
            {p.emoji} {p.name}
          </button>
        ))}
      </div>

      <div className="space-y-6">
        <Card title="Vaccinations">
          <ul className="divide-y divide-neutral-100">
            {vaccinations.filter((v) => match(v.petId)).map((v) => (
              <li key={v.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{v.name} <span className="font-normal text-neutral-500">· {name(v.petId)}</span></p>
                  <p className="text-sm text-neutral-600">Given {v.date}, next due {v.nextDue}</p>
                </div>
                <StatusPill status={v.status} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Vet visits">
            <ul className="space-y-4">
              {visits.filter((v) => match(v.petId)).map((v) => (
                <li key={v.id}>
                  <p className="font-semibold">{v.reason} <span className="font-normal text-neutral-500">· {name(v.petId)}, {v.date}</span></p>
                  <p className="text-sm text-neutral-600">{v.vet}. {v.notes}</p>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Medications">
            <ul className="space-y-4">
              {medications.filter((m) => match(m.petId)).map((m) => (
                <li key={m.id}>
                  <p className="font-semibold">{m.name} <span className="font-normal text-neutral-500">· {name(m.petId)}</span></p>
                  <p className="text-sm text-neutral-600">{m.dose}, {m.schedule} ({m.until})</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
