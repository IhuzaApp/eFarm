"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, KeyRound, MapPin, PawPrint, Phone } from "lucide-react";
import { completeBookingAction, decideBookingAction, openBookingAnimalAction } from "@/app/actions/vets";
import { StatusPill } from "@/components/dashboard/ui";
import { MAX_CODE_ATTEMPTS } from "@/lib/escrow";
import { formatWhen, specialtyLabel, statusLabel, type Booking } from "@/lib/vets";
import { cn, formatMoney } from "@/lib/utils";

const pillFor: Record<Booking["status"], string> = {
  awaiting_payment: "Pending", requested: "Requested", confirmed: "Approved", completed: "Completed", declined: "Declined", cancelled: "Cancelled",
};

/** After the visit the vet asks the customer for the code. A correct code releases the fee to the vet's wallet. */
function CodeEntry({ booking }: { booking: Booking }) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | undefined>();
  const [lockedNow, setLockedNow] = useState(false);

  if (lockedNow || booking.failedAttempts >= MAX_CODE_ATTEMPTS) {
    return <p className="mt-3 text-xs font-medium text-rose-700">Locked after {MAX_CODE_ATTEMPTS} wrong codes. Contact eFarm support to resolve this payment.</p>;
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return setMessage({ ok: false, text: "Ask the customer for their 6-digit code." });
    startTransition(async () => {
      const result = await completeBookingAction(booking.number, value);
      setValue("");
      if (result.status === "released") setMessage({ ok: true, text: "Code accepted. Your fee is in your wallet." });
      else if (result.status === "wrong") setMessage({ ok: false, text: `That code is not right. ${result.remaining} ${result.remaining === 1 ? "try" : "tries"} left.` });
      else if (result.status === "locked") { setLockedNow(true); setMessage(undefined); }
      else if (result.status === "invalid") setMessage({ ok: false, text: "The code is 6 digits." });
      else setMessage({ ok: false, text: "This booking is no longer waiting for a code." });
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 rounded-2xl bg-primary-50 p-4 ring-1 ring-primary-100">
      <label htmlFor={id} className="text-sm font-semibold text-primary-900">After the visit, enter the customer&apos;s code to get paid</label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input id={id} value={value} onChange={(e) => { setValue(e.target.value); setMessage(undefined); }} inputMode="numeric" autoComplete="off" placeholder="000-000" maxLength={7} disabled={pending}
            className="w-36 rounded-full border border-neutral-200 bg-white py-2.5 pl-9 pr-3 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60" />
        </div>
        <button type="submit" disabled={pending} className="rounded-full bg-primary-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-60">{pending ? "Checking…" : "Release payment"}</button>
      </div>
      {message && <p role="status" className={cn("mt-2 text-xs font-medium", message.ok ? "text-primary-700" : "text-rose-700")}>{message.text}</p>}
    </form>
  );
}

function Card({ booking }: { booking: Booking }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | undefined>();

  const decide = (decision: "confirm" | "decline") =>
    startTransition(async () => {
      const result = await decideBookingAction(booking.number, decision);
      if (result === "slot-taken") setMessage("You already have a confirmed visit in that time.");
      else if (result === "not-actionable") setMessage("This booking can no longer be changed.");
      else setMessage(undefined);
      router.refresh();
    });

  const openAnimal = () =>
    startTransition(async () => {
      const result = await openBookingAnimalAction(booking.number);
      if (result.ok) router.push(`/vet/animals/${result.id}`);
      else setMessage("That animal file could not be opened.");
    });

  return (
    <li className={cn("rounded-3xl bg-white p-5 shadow-soft sm:p-6", booking.urgent && booking.status === "requested" && "ring-2 ring-rose-300")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-bold">{booking.service}</p>
          <p className="text-sm text-neutral-600">{booking.counterpart} · {booking.number}</p>
        </div>
        <div className="text-right">
          <p className="font-bold">{formatMoney(booking.fee)}</p>
          <StatusPill status={pillFor[booking.status]} />
        </div>
      </div>

      <p className="mt-3 text-sm font-semibold">{formatWhen(booking.start, booking.durationMinutes)}</p>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden /><dd>{booking.location}</dd></div>
        <div className="flex items-start gap-1.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden /><dd><a href={`tel:${booking.phone.replace(/[^+\d]/g, "")}`} className="font-medium text-primary-700 hover:underline">{booking.phone}</a></dd></div>
        <div className="flex items-start gap-1.5"><PawPrint className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
          <dd>{booking.animalsCount} {booking.animalsCount === 1 ? "animal" : "animals"} · {specialtyLabel(booking.animalType)}{booking.animalId && <> · <span className="font-mono">{booking.animalId}</span></>}</dd></div>
      </dl>
      {booking.urgent && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700"><AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Urgent</p>}
      {booking.details && <p className="mt-3 rounded-2xl bg-neutral-50 p-3 text-sm text-neutral-700">{booking.details}</p>}

      {booking.animalId && booking.status !== "declined" && booking.status !== "cancelled" && (
        <button type="button" onClick={openAnimal} disabled={pending} className="mt-3 rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold hover:border-primary-300 disabled:opacity-60">
          Open animal file {booking.animalId}
        </button>
      )}

      {booking.status === "requested" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => decide("confirm")} disabled={pending} className="rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">Confirm I will come</button>
          <button type="button" onClick={() => decide("decline")} disabled={pending} className="rounded-full border border-neutral-200 px-6 py-3 text-sm font-semibold hover:border-rose-300 hover:text-rose-700 disabled:opacity-60">Decline and refund</button>
        </div>
      )}
      {booking.status === "confirmed" && booking.payment === "held" && <CodeEntry booking={booking} />}
      {message && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{message}</p>}
      {booking.status === "completed" && <p className="mt-3 text-sm text-primary-700">Paid. {statusLabel.completed}.</p>}
    </li>
  );
}

function Group({ title, hint, bookings }: { title: string; hint?: string; bookings: Booking[] }) {
  if (bookings.length === 0) return null;
  return (
    <section>
      <h2 className="text-lg font-bold">{title} <span className="text-sm font-normal text-neutral-500">({bookings.length})</span></h2>
      {hint && <p className="mb-3 text-sm text-neutral-600">{hint}</p>}
      <ul className="mt-3 space-y-4">{bookings.map((b) => <Card key={b.number} booking={b} />)}</ul>
    </section>
  );
}

export default function VetBookings({ bookings }: { bookings: Booking[] }) {
  if (bookings.length === 0) {
    return <p className="rounded-3xl bg-white p-10 text-center text-sm text-neutral-500 shadow-soft">No bookings yet. Customers book you from your page in the vet directory, once your services and speciality are set.</p>;
  }
  const waiting = bookings.filter((b) => b.status === "requested").sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.start.localeCompare(b.start));
  const upcoming = bookings.filter((b) => b.status === "confirmed");
  const past = bookings.filter((b) => ["completed", "declined", "cancelled"].includes(b.status)).sort((a, b) => b.start.localeCompare(a.start));

  return (
    <div className="space-y-8">
      <Group title="Waiting for your answer" hint="These customers have paid. The fee is held until the visit is done." bookings={waiting} />
      <Group title="Confirmed visits" bookings={upcoming} />
      <Group title="History" bookings={past} />
    </div>
  );
}
