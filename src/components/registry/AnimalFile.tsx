"use client";

import { Eye } from "lucide-react";
import IdChip from "@/components/registry/IdChip";
import RecordBook, { type Viewer } from "@/components/registry/RecordBook";
import { animalCategoryEmoji, getAnimalCategory } from "@/data/categories";
import { getRegistryAnimal } from "@/data/registry";
import { formatDateTime } from "@/lib/admin";
import { formatDate } from "@/lib/farm";
import { effectiveAnimal, type ReleaseMap } from "@/lib/registry";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";
import { useRegistryStore } from "@/store/registry";

const card = "rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm";

/** The complete file for one animal or group, found by its registry ID. */
export default function AnimalFile({ animalId, viewer }: { animalId: string; viewer: Viewer }) {
  const escrow = useAdminStore((s) => s.escrow);
  const access = useRegistryStore((s) => s.access);

  const base = getRegistryAnimal(animalId);
  if (!base) {
    return <p className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-neutral-600">No animal found with the ID {animalId}.</p>;
  }

  const releases: ReleaseMap = Object.fromEntries(Object.entries(escrow).map(([id, o]) => [id, o ? { at: o.at, by: o.by } : undefined]));
  const animal = effectiveAnimal(base, releases);
  const views = access.filter((a) => a.animalId === animal.id);

  const rows: [string, string][] = [
    ["Animal", `${getAnimalCategory(animal.categoryId)?.name ?? "Animal"}, ${animal.breed}`],
    ["Type", animal.kind === "group" ? `Group of ${animal.quantity.toLocaleString("en-US")}` : "Individual"],
    ["Owner", animal.owner],
    ["Identification", animal.identifier ? `${animal.identifier.kind}: ${animal.identifier.value}` : "None recorded"],
    ["Registered", formatDate(animal.registeredOn)],
    ["Status", animal.status],
    ["Verification", animal.verification],
  ];

  return (
    <div className="space-y-6">
      <header className={cn(card, "flex flex-wrap items-center gap-4")}>
        <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-100 text-4xl">{animalCategoryEmoji(animal.categoryId)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{animal.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2"><IdChip id={animal.id} /><span className="text-sm text-neutral-500">{animal.breed}</span></div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <section className={card} aria-label="Details">
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Details</h2>
            <dl className="divide-y divide-neutral-100">
              {rows.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5 text-sm">
                  <dt className="text-neutral-500">{k}</dt>
                  <dd className="break-words font-medium text-neutral-900">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          {viewer !== "vet" && (
            <section className={card} aria-label="Who has looked at this file">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-neutral-900"><Eye className="h-4 w-4 text-neutral-400" aria-hidden /> Who has looked at this file</h2>
              {views.length === 0 ? (
                <p className="text-sm text-neutral-500">No one has looked up this file yet. Every lookup by a vet is recorded here.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {views.map((v) => <li key={v.id}><span className="font-medium text-neutral-900">{v.by}</span> <span className="text-neutral-500">· {formatDateTime(v.at)}</span></li>)}
                </ul>
              )}
            </section>
          )}
        </div>

        <section className={cn(card, "lg:col-span-2")} aria-label="Records">
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Records</h2>
          <RecordBook animalId={animal.id} viewer={viewer} />
        </section>
      </div>
    </div>
  );
}
