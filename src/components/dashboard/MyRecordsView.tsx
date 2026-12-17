"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Card } from "@/components/dashboard/ui";
import { animalCategoryEmoji } from "@/data/categories";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { MyRecord } from "@/server/dal/myRecords";

interface Props {
  animals: { id: string; name: string; categoryId: string }[];
  records: MyRecord[];
}

function Verified({ status }: { status: MyRecord["verification"] }) {
  if (status === "verified") return <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified</span>;
  if (status === "rejected") return <span className="text-xs font-medium text-rose-700">Rejected</span>;
  return <span className="text-xs font-medium text-amber-700">Not yet verified</span>;
}

function Empty({ text }: { text: string }) {
  return <p className="text-sm text-neutral-500">{text}</p>;
}

/** Records for all of the owner's animals, with a tab per animal. */
export default function MyRecordsView({ animals, records }: Props) {
  const [animalId, setAnimalId] = useState("all");
  const shown = records.filter((r) => animalId === "all" || r.animalId === animalId);
  const of = (group: MyRecord["group"]) => shown.filter((r) => r.group === group);
  const tabs = [{ id: "all", name: "All animals", emoji: "🐾" }, ...animals.map((a) => ({ id: a.id, name: a.name, emoji: animalCategoryEmoji(a.categoryId) }))];

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Animal">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={animalId === t.id}
            onClick={() => setAnimalId(t.id)}
            className={cn("rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors", animalId === t.id ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white hover:border-primary-300")}
          >
            {t.emoji} {t.name}
          </button>
        ))}
      </div>

      <div className="space-y-6">
        <Card title="Vaccinations">
          {of("vaccination").length === 0 ? <Empty text="No vaccinations recorded yet." /> : (
            <ul className="divide-y divide-neutral-100">
              {of("vaccination").map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-semibold">{v.title} <span className="font-normal text-neutral-500">· <Link href={`/dashboard/my-animals/${v.animalId}`} className="hover:underline">{v.animalName}</Link></span></p>
                    <p className="text-sm text-neutral-600">Given {formatDate(v.date)}{v.nextDue ? `, next due ${formatDate(v.nextDue)}` : ""}. Entered by {v.by}.</p>
                  </div>
                  <Verified status={v.verification} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Vet visits and treatments">
            {of("visit").length === 0 ? <Empty text="No visits or treatments recorded yet." /> : (
              <ul className="space-y-4">
                {of("visit").map((v) => (
                  <li key={v.id}>
                    <p className="font-semibold">{v.title} <span className="font-normal text-neutral-500">· {v.animalName}, {formatDate(v.date)}</span></p>
                    <p className="text-sm text-neutral-600">By {v.by}. <Verified status={v.verification} /></p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Medications">
            {of("medication").length === 0 ? <Empty text="No medications recorded yet." /> : (
              <ul className="space-y-4">
                {of("medication").map((m) => (
                  <li key={m.id}>
                    <p className="font-semibold">{m.title} <span className="font-normal text-neutral-500">· {m.animalName}, {formatDate(m.date)}</span></p>
                    <p className="text-sm text-neutral-600">By {m.by}. <Verified status={m.verification} /></p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
