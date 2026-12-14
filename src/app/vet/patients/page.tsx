"use client";

import Link from "next/link";
import { animalCategoryEmoji } from "@/data/categories";
import { registryAnimals } from "@/data/registry";
import IdChip from "@/components/registry/IdChip";
import { DEMO_VET } from "@/lib/registry";
import { formatDate } from "@/lib/farm";
import { useRegistryStore } from "@/store/registry";

/** Animals this vet has treated, plus the files they opened this session. */
export default function VetPatientsPage() {
  const access = useRegistryStore((s) => s.access);
  const added = useRegistryStore((s) => s.added);

  const treated = new Set(
    registryAnimals
      .filter((a) => a.events.some((e) => e.source === "vet" && e.by === DEMO_VET.name) || (added[a.id] ?? []).some((e) => e.by === DEMO_VET.name))
      .map((a) => a.id),
  );
  const opened = new Set(access.filter((a) => a.by === DEMO_VET.name).map((a) => a.animalId));
  const patients = registryAnimals.filter((a) => treated.has(a.id) || opened.has(a.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">My patients</h1>
        <p className="mt-1 text-sm text-neutral-600">Animals you have treated or opened. Open one to see the full history.</p>
      </div>

      {patients.length === 0 ? (
        <p className="rounded-3xl bg-white p-10 text-center text-sm text-neutral-500 shadow-soft">No patients yet. <Link href="/vet" className="font-semibold text-primary-700 hover:underline">Find an animal by its ID</Link>.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {patients.map((a) => {
            const last = [...a.events, ...(added[a.id] ?? [])].filter((e) => e.source === "vet" && e.by === DEMO_VET.name).sort((x, y) => y.date.localeCompare(x.date))[0];
            return (
              <li key={a.id}>
                <Link href={`/vet/animals/${a.id}`} className="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-soft transition-shadow hover:shadow-lg">
                  <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-3xl">{animalCategoryEmoji(a.categoryId)}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-neutral-900">{a.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2"><IdChip id={a.id} /><span className="text-xs text-neutral-500">{a.owner}</span></span>
                    <span className="mt-1 block text-xs text-neutral-500">{last ? `Last visit ${formatDate(last.date)}` : "Opened this session"}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
