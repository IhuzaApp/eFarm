import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/ui";
import { ErrorState } from "@/components/farm/StateViews";
import VetBookings from "@/components/vets/VetBookings";
import { listVetBookings } from "@/server/dal/vets";
import { requireSession } from "@/server/session";
import type { Booking } from "@/lib/vets";

export const metadata = { title: "Veterinarian portal | eFarm" };

async function Bookings() {
  const session = await requireSession("vet");
  let bookings: Booking[];
  try {
    bookings = await listVetBookings(session);
  } catch {
    return <ErrorState title="Bookings are unavailable" text="We could not load your bookings. Try again in a moment." />;
  }
  return <VetBookings bookings={bookings} />;
}

export default function VetHomePage() {
  return (
    <>
      <PageHeader title="Bookings" subtitle="Visits customers have paid for. Confirm that you will come, and after the visit enter the customer's code to get paid." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-neutral-100" aria-busy="true" />}>
        <Bookings />
      </Suspense>
    </>
  );
}
