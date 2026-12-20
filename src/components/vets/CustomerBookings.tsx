"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, Eye, EyeOff, Lock, MapPin, PawPrint } from "lucide-react";
import { bookingCancelQuoteAction, cancelBookingAction, revealBookingCodeAction } from "@/app/actions/vets";
import { StatusPill } from "@/components/dashboard/ui";
import PayDialog from "@/components/payments/PayDialog";
import { formatWhen, paymentLabel, specialtyLabel, statusLabel, type Booking } from "@/lib/vets";
import { cn, formatMoney } from "@/lib/utils";

const tint: Record<Booking["status"], string> = {
  awaiting_payment: "Pending",
  requested: "Requested",
  confirmed: "Approved",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
};

function CodeBox({ number }: { number: string }) {
  const [code, setCode] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const [gone, setGone] = useState(false);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    if (code) return setCode(undefined);
    startTransition(async () => {
      const result = await revealBookingCodeAction(number);
      if (result.ok) setCode(result.code);
      else setGone(true);
    });
  };
  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-100">
      <p className="flex items-center gap-2 text-sm font-semibold text-sky-900"><Lock className="h-4 w-4" aria-hidden /> Your payment is held</p>
      <p className="mt-1 text-sm text-sky-900/80">The vet is paid only after the visit. When they have finished, give them this code. Do not share it before the visit is done.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-xl bg-white px-4 py-2 font-mono text-xl font-bold tracking-[0.25em] shadow-soft" aria-label={code ? `Code ${code.replace(/\D/g, "").split("").join(" ")}` : "Code hidden"}>{code ?? "••• •••"}</span>
        <button type="button" onClick={toggle} disabled={pending} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-60">
          {code ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />} {code ? "Hide" : pending ? "Loading…" : "Show code"}
        </button>
        {code && (
          <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100">
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />} {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
      {gone && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">The code is not available any more.</p>}
    </div>
  );
}

function Actions({ booking }: { booking: Booking }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | undefined>();

  const paid = booking.payment === "held";
  // The fee, and whether the visit is too close to cancel, are worked out on the server and shown before anything happens.
  const cancel = () =>
    startTransition(async () => {
      setMessage(undefined);
      const quote = await bookingCancelQuoteAction(booking.number);
      if (!quote) return setMessage("This booking cannot be cancelled.");
      if (!quote.allowed) return setMessage(quote.reason);
      const warning = quote.deposit > 0
        ? `If you cancel, eFarm keeps ${quote.pct}% of your deposit (${formatMoney(quote.fee)}) and returns ${formatMoney(quote.refund)}. Cancel this booking?`
        : "Nothing has been charged. Cancel this booking?";
      if (!window.confirm(warning)) return;
      const result = await cancelBookingAction(booking.number);
      if (result.ok) router.refresh();
      else setMessage(result.error);
    });

  const canCancel = booking.status === "awaiting_payment" || booking.status === "requested" || booking.status === "confirmed";

  return (
    <div className="mt-4">
      {booking.status === "awaiting_payment" && (
        <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
          <p className="text-sm font-semibold text-amber-900">Pay {formatMoney(booking.fee)} to send this request to the vet</p>
          <p className="mt-1 text-xs text-amber-900/80">Pay with MTN or Airtel Mobile Money, or a card. You can pay part of the fee now or all of it. It is held until the visit is done, and the vet is paid only when you give them your confirmation code.</p>
          <div className="mt-3">
            <PayDialog purpose="vet_booking" reference={booking.number} amount={booking.fee} title={`${booking.service} · ${booking.number}`} defaultPhone={booking.phone} />
          </div>
        </div>
      )}
      {(booking.status === "requested" || booking.status === "confirmed") && paid && <CodeBox number={booking.number} />}
      {canCancel && (
        <button type="button" onClick={cancel} disabled={pending} className="mt-3 text-xs font-semibold text-rose-700 hover:underline disabled:opacity-60">
          {pending ? "Checking…" : "Cancel this booking"}
        </button>
      )}
      {message && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{message}</p>}
    </div>
  );
}

const next: Partial<Record<Booking["status"], string>> = {
  requested: "Waiting for the vet to confirm they will come.",
  confirmed: "The vet confirmed they will come.",
  declined: "The vet could not take this visit. Your fee was returned.",
  cancelled: "You cancelled this booking.",
  completed: "The visit is done and the vet has been paid.",
};

export default function CustomerBookings({ bookings, highlight }: { bookings: Booking[]; highlight?: string }) {
  if (bookings.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center shadow-soft">
        <p className="text-4xl" aria-hidden>🩺</p>
        <p className="mt-3 font-semibold">No vet bookings yet</p>
        <Link href="/vets" className="mt-4 inline-block rounded-full bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Find a vet</Link>
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {bookings.map((b) => (
        <li key={b.number} className={cn("rounded-3xl bg-white p-5 shadow-soft sm:p-6", highlight === b.number && "ring-2 ring-primary-500")}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-lg font-bold">{b.service}</p>
              <p className="text-sm text-neutral-600">{b.counterpart}{b.clinic && ` · ${b.clinic}`} · {b.number}</p>
            </div>
            <div className="text-right">
              <p className="font-bold">{formatMoney(b.fee)}</p>
              <StatusPill status={tint[b.status]} />
            </div>
          </div>

          <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-neutral-500">When</dt><dd className="font-medium">{formatWhen(b.start, b.durationMinutes)}</dd></div>
            <div><dt className="text-xs text-neutral-500">Status</dt><dd className="font-medium">{statusLabel[b.status]} · payment {paymentLabel[b.payment].toLowerCase()}</dd></div>
            <div className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden /><dd>{b.location}</dd></div>
            <div className="flex items-start gap-1.5"><PawPrint className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
              <dd>{b.animalsCount} {b.animalsCount === 1 ? "animal" : "animals"} · {specialtyLabel(b.animalType)}{b.animalId && <> · <span className="font-mono">{b.animalId}</span></>}</dd></div>
          </dl>
          {b.urgent && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700"><AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Marked urgent</p>}
          {next[b.status] && <p className="mt-3 text-sm text-neutral-600">{next[b.status]}</p>}

          <Actions booking={b} />
        </li>
      ))}
    </ul>
  );
}
