import { Suspense } from "react";
import Link from "next/link";
import CustomerBookings from "@/components/vets/CustomerBookings";
import { ErrorState } from "@/components/farm/StateViews";
import { listMyBookings } from "@/server/dal/vets";
import { requireSession } from "@/server/session";
import type { Booking } from "@/lib/vets";

export const metadata = { title: "My vet bookings | eFarm" };

async function List({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const session = await requireSession("buyer", "seller");
  const { new: highlight } = await searchParams;
  let bookings: Booking[];
  try {
    bookings = await listMyBookings(session);
  } catch {
    return <ErrorState title="Bookings are unavailable" text="We could not load your bookings. Try again in a moment." />;
  }
  return <CustomerBookings bookings={bookings} highlight={highlight} />;
}

export default function MyBookingsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">My vet bookings</h1>
          <p className="mt-1 text-neutral-600">Pay to send a request, see when the vet confirms, and keep your code for after the visit.</p>
        </div>
        <Link href="/vets" className="rounded-full bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Book another vet</Link>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-neutral-100" aria-busy="true" />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
