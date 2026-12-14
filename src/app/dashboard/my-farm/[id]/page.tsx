import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, MapPin } from "lucide-react";
import { Card } from "@/components/dashboard/ui";
import { SampleDataNote } from "@/components/farm/badges";
import HealthRecordsView from "@/components/farm/HealthRecordsView";
import QuantityLog from "@/components/farm/QuantityLog";
import RegistryLink from "@/components/registry/RegistryLink";
import { registryIdFor } from "@/data/registry";
import { farmHoldings, getFarmHolding } from "@/data/farm";
import { farmCategoryEmoji, getFarmCategory } from "@/data/farmCategories";
import { deliveryLabels, formatDate, holdingQuantity } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";

export function generateStaticParams() {
  return farmHoldings.map((h) => ({ id: h.id }));
}

export default function FarmHoldingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/dashboard/my-animals" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> My animals
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <HoldingDetails params={params} />
      </Suspense>
    </>
  );
}

async function HoldingDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = getFarmHolding(id);
  if (!h) notFound();

  const info: [string, string][] = [
    ["Farm", h.farmName],
    ["District", h.farmDistrict],
    ["Animal", getFarmCategory(h.categoryId)?.name ?? "Livestock"],
    ["Breed", h.breed],
    [h.kind === "batch" ? "Batch ID" : "Animal tag", h.health.identification.value],
    ["Acquired", formatDate(h.acquiredOn)],
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] bg-primary-100 p-6 sm:p-8 flex flex-wrap items-center gap-6">
        <span className="w-24 h-24 rounded-3xl bg-white/70 flex items-center justify-center text-6xl" aria-hidden>{farmCategoryEmoji(h.categoryId)}</span>
        <div className="flex-1 min-w-[12rem]">
          <h1 className="text-3xl font-extrabold tracking-tight">{h.name}</h1>
          <p className="text-neutral-700">{getFarmCategory(h.categoryId)?.name} · {h.breed}</p>
          <RegistryLink id={registryIdFor("holding", h.id)} />
          <p className="mt-1 text-sm text-neutral-600 inline-flex items-center gap-1"><MapPin className="w-4 h-4 text-primary-600" aria-hidden /> {h.farmName}, {h.farmDistrict}</p>
        </div>
        <div className="text-right">
          <p className="text-5xl font-extrabold leading-none">{holdingQuantity(h).toLocaleString("en-US")}</p>
          <p className="text-sm text-neutral-600 mt-1">{h.kind === "batch" ? "animals now" : "animal"}</p>
        </div>
      </section>

      <SampleDataNote>Sample data. Entries you add below stay in this view until the backend is connected.</SampleDataNote>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Farm & identification">
          <dl className="divide-y divide-neutral-100">
            {info.map(([k, v]) => (
              <div key={k} className="flex justify-between py-2.5 text-sm"><dt className="text-neutral-500">{k}</dt><dd className="font-semibold text-right">{v}</dd></div>
            ))}
          </dl>
        </Card>

        <Card title="Ownership & transfers">
          <ol className="space-y-4">
            {h.ownership.map((o) => (
              <li key={`${o.party}-${o.from}`} className="flex gap-3">
                <span className="mt-1.5 w-3 h-3 rounded-full bg-primary-600 shrink-0" />
                <div>
                  <p className="font-semibold flex items-center gap-1">
                    {o.party}
                    {o.verified ? <BadgeCheck className="w-4 h-4 text-primary-600" aria-label="Verified transfer" /> : <span className="text-xs font-medium text-amber-700">(transfer not verified)</span>}
                  </p>
                  <p className="text-sm text-neutral-600">{formatDate(o.from)} → {o.to === "Present" ? "Present" : formatDate(o.to)} · {o.quantity.toLocaleString("en-US")} animal{o.quantity === 1 ? "" : "s"}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card title="Quantity history">
        <QuantityLog initial={h.quantityHistory} />
      </Card>

      <Card title="Purchase history">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-500">
                <th className="pb-2 pr-4 font-medium">Order</th>
                <th className="pb-2 pr-4 font-medium">Date</th>
                <th className="pb-2 pr-4 font-medium">Seller</th>
                <th className="pb-2 pr-4 font-medium text-right">Qty</th>
                <th className="pb-2 pr-4 font-medium text-right">Unit price</th>
                <th className="pb-2 pr-4 font-medium">Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {h.purchases.map((p) => (
                <tr key={p.orderRef}>
                  <td className="py-3 pr-4 font-semibold">{p.orderRef}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{formatDate(p.date)}</td>
                  <td className="py-3 pr-4">{p.seller}</td>
                  <td className="py-3 pr-4 text-right">{p.quantity.toLocaleString("en-US")}</td>
                  <td className="py-3 pr-4 text-right">{formatMoney(p.unitPrice)}</td>
                  <td className="py-3 pr-4">{deliveryLabels[p.delivery].title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Health & vaccination records">
        <HealthRecordsView profile={h.health} />
      </Card>
    </div>
  );
}
