import { Suspense } from "react";
import Link from "next/link";
import VetDirectory from "@/components/vets/VetDirectory";
import { ErrorState } from "@/components/farm/StateViews";
import { listVetListings } from "@/server/dal/vets";
import { getSession } from "@/server/session";
import type { VetListing } from "@/lib/vets";

export const metadata = { title: "Find a vet | eFarm" };

async function Directory() {
  let vets: VetListing[];
  try {
    vets = await listVetListings();
  } catch {
    return <ErrorState title="Vets are unavailable" text="We could not load the vets. Try again in a moment." />;
  }
  return <VetDirectory vets={vets} />;
}

async function MyBookingsLink() {
  const session = await getSession();
  if (!session || (session.role !== "buyer" && session.role !== "seller")) return null;
  return <Link href="/vets/bookings" className="rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-sm font-semibold hover:border-primary-300">My vet bookings</Link>;
}

export default function VetsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Find a vet</h1>
          <p className="mt-1 max-w-2xl text-neutral-600">Licensed vets for pets and farm animals. See what they treat and their fees, then book a visit on the day you need. Your fee is held until the visit is done.</p>
        </div>
        <Suspense fallback={null}><MyBookingsLink /></Suspense>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-neutral-100" aria-busy="true" />}>
        <Directory />
      </Suspense>
    </div>
  );
}
