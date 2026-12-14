import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, FileText, Heart, Inbox, MapPin, Pencil, ShieldCheck } from "lucide-react";
import { Card, StatTile, StatusPill } from "@/components/dashboard/ui";
import { PLATFORM_FEE_RATE, sellerListings, sellerRequests } from "@/data/dashboard";
import { formatMoney } from "@/lib/utils";

export function generateStaticParams() {
  return sellerListings.map((l) => ({ id: l.id }));
}

export default function ListingDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/seller/listings" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> All listings
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <ListingDetails params={params} />
      </Suspense>
    </>
  );
}

async function ListingDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const l = sellerListings.find((x) => x.id === id);
  if (!l) notFound();

  const requests = sellerRequests.filter((r) => r.pet === l.petName);
  const fee = l.price ? l.price * PLATFORM_FEE_RATE : 0;

  const details: [string, string][] = [
    ["Name", l.petName],
    ["Breed", l.breed],
    ["Age", l.age],
    ["Gender", l.gender],
    ["Health status", l.health],
    ["Microchip", l.microchip ? "Registered" : "Not registered"],
    ["Listed on", l.listedOn],
    ["Public location", l.location],
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-[2rem] bg-primary-100 p-6 sm:p-8 flex flex-wrap items-center gap-6">
        <span className="w-28 h-28 rounded-3xl bg-white/70 flex items-center justify-center text-7xl">{l.emoji}</span>
        <div className="flex-1 min-w-[12rem]">
          <StatusPill status={l.status} />
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight">{l.petName}</h1>
          <p className="text-neutral-700">{l.breed} · {l.age} · {l.gender}</p>
          <p className="mt-1 text-2xl font-bold text-primary-700">{l.price ? formatMoney(l.price) : "Adoption"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {l.publicId ? (
            <Link href={`/pets/${l.publicId}`} className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors"><Eye className="w-4 h-4" /> View public page</Link>
          ) : (
            <span className="rounded-full bg-white/70 px-5 py-2.5 text-sm font-medium text-neutral-600">Public page available once approved</span>
          )}
          <button className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold shadow-soft hover:shadow-lift transition-shadow"><Pencil className="w-4 h-4" /> Edit listing</button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatTile label="Views" value={l.views} tint="bg-sky-100" icon={Eye} />
        <StatTile label="Saves" value={l.saves} tint="bg-rose-100" icon={Heart} />
        <StatTile label="Requests" value={l.requests} tint="bg-accent-100" icon={Inbox} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Pet information">
          <dl className="divide-y divide-neutral-100">
            {details.map(([k, v]) => (
              <div key={k} className="flex justify-between py-2.5 text-sm">
                <dt className="text-neutral-500">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-neutral-700 leading-relaxed">{l.description}</p>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-neutral-500"><MapPin className="w-3.5 h-3.5 text-primary-600" /> Buyers only see the approximate location above, never your address.</p>
        </Card>

        <div className="space-y-6">
          <Card title="Health documentation">
            <ul className="flex flex-wrap gap-2">
              {l.vaccinations.map((v) => (
                <li key={v} className="rounded-full bg-primary-50 text-primary-700 px-3 py-1 text-sm font-medium">{v}</li>
              ))}
            </ul>
            <ul className="mt-4 space-y-2">
              {l.documents.map((d) => (
                <li key={d} className="flex items-center gap-2 text-sm"><FileText className="w-4 h-4 text-neutral-400" /> {d}</li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-neutral-500"><ShieldCheck className="w-3.5 h-3.5 text-primary-600" /> Full records are shared only with approved buyers.</p>
          </Card>

          {l.price && (
            <Card title="Pricing & payout">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-neutral-500">Listing price</dt><dd className="font-semibold">{formatMoney(l.price)}</dd></div>
                <div className="flex justify-between"><dt className="text-neutral-500">Platform fee ({PLATFORM_FEE_RATE * 100}%)</dt><dd className="font-semibold">-{formatMoney(fee)}</dd></div>
                <div className="flex justify-between border-t border-neutral-100 pt-2 text-base"><dt className="font-semibold">You receive</dt><dd className="font-extrabold text-primary-700">{formatMoney(l.price - fee)}</dd></div>
              </dl>
            </Card>
          )}
        </div>
      </div>

      <Card title="Requests for this listing">
        {requests.length ? (
          <ul className="divide-y divide-neutral-100">
            {requests.map((r) => (
              <li key={r.id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{r.buyer}</p>
                  <p className="text-sm text-neutral-500">{r.type} request · {r.date}</p>
                </div>
                <button className="rounded-full bg-primary-600 text-white px-4 py-1.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Review</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">No open requests.</p>
        )}
      </Card>
    </div>
  );
}
