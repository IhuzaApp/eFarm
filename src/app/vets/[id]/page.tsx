import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { MapPin, Stethoscope } from "lucide-react";
import BookingForm from "@/components/vets/BookingForm";
import { ErrorState } from "@/components/farm/StateViews";
import { bookingDateRange, specialties } from "@/lib/vets";
import { formatMoney } from "@/lib/utils";
import { getVetListing } from "@/server/dal/vets";
import { getSettings } from "@/server/dal/settings";
import { getSession } from "@/server/session";
import type { VetListing } from "@/lib/vets";

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let vet: VetListing | null;
  try {
    vet = await getVetListing(id);
  } catch {
    return <ErrorState title="This vet is unavailable" text="We could not load this page. Try again in a moment." />;
  }
  if (!vet) notFound();

  const session = await getSession();
  await connection();
  const range = bookingDateRange();
  const settings = await getSettings();
  const canBook = session?.role === "buyer" || session?.role === "seller";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_28rem]">
      <div className="space-y-6">
        <section className="rounded-3xl bg-white p-6 shadow-soft">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Stethoscope className="h-7 w-7" aria-hidden /></span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{vet.name}</h1>
              <p className="text-neutral-600">{vet.clinic}</p>
              {(vet.district || vet.city) && <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-600"><MapPin className="h-4 w-4" aria-hidden /> {[vet.district, vet.city].filter(Boolean).join(", ")}</p>}
            </div>
          </div>
          <h2 className="mt-5 text-sm font-semibold">Treats</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {vet.specialties.length === 0 ? <span className="text-sm text-neutral-500">Not set yet</span> : specialties.filter((s) => vet.specialties.includes(s.key)).map((s) => (
              <span key={s.key} className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">{s.label} <span className="font-normal text-primary-700/70">· {s.hint}</span></span>
            ))}
          </div>
          {vet.about && <p className="mt-5 text-sm text-neutral-700">{vet.about}</p>}
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-soft">
          <h2 className="text-lg font-bold">Services and fees</h2>
          {vet.services.length === 0 ? <p className="mt-2 text-sm text-neutral-500">No services listed yet.</p> : (
            <ul className="mt-3 divide-y divide-neutral-100">
              {vet.services.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                  <div><p className="font-semibold">{s.name}</p><p className="text-xs text-neutral-500">About {s.durationMinutes} min{s.description && ` · ${s.description}`}</p></div>
                  <p className="font-bold">{formatMoney(s.fee)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div>
        {canBook ? (
          <BookingForm vet={vet} minDate={range.min} maxDate={range.max} minLeadHours={settings.bookingMinLeadHours} />
        ) : (
          <div className="rounded-3xl bg-white p-6 text-center shadow-soft">
            <p className="font-semibold">{session ? "Booking is for buyer and seller accounts" : "Sign in to book this vet"}</p>
            <p className="mt-1 text-sm text-neutral-600">{session ? "Vets cannot book visits." : "Create a free account or sign in to choose a day and pay the visit fee."}</p>
            {!session && (
              <div className="mt-4 flex justify-center gap-2">
                <Link href="/login" className="rounded-full bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Sign in</Link>
                <Link href="/register" className="rounded-full border border-neutral-200 px-6 py-2.5 text-sm font-semibold hover:border-primary-300">Create account</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function VetPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href="/vets" className="mb-4 inline-flex text-sm font-medium text-neutral-600 hover:text-primary-600">← All vets</Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-neutral-100" aria-busy="true" />}>
        <Detail params={params} />
      </Suspense>
    </div>
  );
}
