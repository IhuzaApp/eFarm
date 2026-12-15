"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Stethoscope } from "lucide-react";
import { specialties, type VetListing } from "@/lib/vets";
import { cn, formatMoney } from "@/lib/utils";

export default function VetDirectory({ vets }: { vets: VetListing[] }) {
  const [filter, setFilter] = useState<string>("all");
  const shown = filter === "all" ? vets : vets.filter((v) => v.specialties.some((s) => s === filter));

  return (
    <div>
      <div role="group" aria-label="Filter by speciality" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ key: "all", label: "All vets" }, ...specialties].map((s) => (
          <button key={s.key} type="button" onClick={() => setFilter(s.key)} aria-pressed={filter === s.key}
            className={cn("shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors", filter === s.key ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white hover:border-primary-300")}>
            {s.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-3xl bg-white p-10 text-center text-sm text-neutral-500 shadow-soft">No vets for this speciality yet.</p>
      ) : (
        <ul className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((v) => {
            const cheapest = v.services[0];
            return (
              <li key={v.id}>
                <Link href={`/vets/${v.id}`} className="flex h-full flex-col rounded-3xl bg-white p-5 shadow-soft transition-shadow hover:shadow-lg">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Stethoscope className="h-6 w-6" aria-hidden /></span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold">{v.name}</p>
                      <p className="truncate text-sm text-neutral-600">{v.clinic}</p>
                    </div>
                  </div>
                  {(v.district || v.city) && <p className="mt-3 flex items-center gap-1.5 text-sm text-neutral-600"><MapPin className="h-4 w-4" aria-hidden /> {[v.district, v.city].filter(Boolean).join(", ")}</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {specialties.filter((s) => v.specialties.includes(s.key)).map((s) => <span key={s.key} className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">{s.label}</span>)}
                  </div>
                  <div className="mt-auto flex items-end justify-between pt-4">
                    <p className="text-sm text-neutral-600">{cheapest ? <>From <span className="text-lg font-bold text-neutral-900">{formatMoney(cheapest.fee)}</span></> : "No services listed"}</p>
                    <span className="text-sm font-semibold text-primary-700">Book →</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
