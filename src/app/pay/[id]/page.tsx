import { Suspense } from "react";
import { notFound } from "next/navigation";
import PaymentStatus from "@/components/payments/PaymentStatus";
import { refreshPayment } from "@/server/dal/payments";
import { requireSession } from "@/server/session";

export const metadata = { title: "Payment | eFarm" };

export default function PayPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Suspense fallback={<div className="mx-auto h-72 max-w-lg animate-pulse rounded-3xl bg-neutral-100" />}>
        <Payment params={params} />
      </Suspense>
    </div>
  );
}

async function Payment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession();
  const view = await refreshPayment(session, id);
  if (!view) notFound();
  return <PaymentStatus initial={view} />;
}
