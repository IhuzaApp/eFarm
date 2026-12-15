"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Loader2, XCircle } from "lucide-react";
import { cancelPaymentAction, refreshPaymentAction } from "@/app/actions/payments";
import { payTitle, type PaymentView } from "@/lib/payments";
import { formatMoney } from "@/lib/utils";

const POLL_MS = 3000;
/** Stop checking after this long. The payment is still found again when the page is opened. */
const GIVE_UP_MS = 12 * 60_000;

/** Shows one payment and keeps asking the server where it stands until it is done. */
export default function PaymentStatus({ initial }: { initial: PaymentView }) {
  const [view, setView] = useState(initial);
  const [waitedOut, setWaitedOut] = useState(false);
  const [message, setMessage] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const startedAt = useRef(0);
  const opened = useRef(false);

  useEffect(() => {
    if (view.status !== "pending") return;
    startedAt.current ||= Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - startedAt.current > GIVE_UP_MS) {
        setWaitedOut(true);
        return clearInterval(timer);
      }
      const next = await refreshPaymentAction(view.id);
      if (next) setView(next);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [view.id, view.status]);

  // A card payer is sent to the secure page once. Coming back to this page never throws them there again.
  useEffect(() => {
    if (view.status === "pending" && view.checkoutUrl && !opened.current && !sessionStorage.getItem(`pay-opened-${view.id}`)) {
      opened.current = true;
      sessionStorage.setItem(`pay-opened-${view.id}`, "1");
      window.location.assign(view.checkoutUrl);
    }
  }, [view.id, view.status, view.checkoutUrl]);

  const cancel = () =>
    startTransition(async () => {
      const ok = await cancelPaymentAction(view.id);
      if (!ok) return setMessage("This payment can no longer be cancelled.");
      const next = await refreshPaymentAction(view.id);
      if (next) setView(next);
    });

  const done = view.status === "succeeded";
  const failed = view.status === "failed" || view.status === "expired" || view.status === "cancelled";

  return (
    <div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center shadow-soft" role="status" aria-live="polite">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-neutral-50">
        {done ? <CheckCircle2 className="h-9 w-9 text-primary-600" aria-hidden /> : failed ? <XCircle className="h-9 w-9 text-rose-500" aria-hidden /> : <Loader2 className="h-9 w-9 animate-spin text-primary-600" aria-hidden />}
      </div>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
        {done ? "Payment received" : failed ? "Payment not completed" : "Waiting for your payment"}
      </h1>
      <p className="mt-1 text-sm text-neutral-500">{payTitle[view.purpose]} · {view.reference} · {formatMoney(view.amount)}</p>
      <p className="mt-4 text-sm text-neutral-700">{view.message}</p>

      {view.status === "pending" && view.checkoutUrl && (
        <div className="mt-5 space-y-2">
          <a href={view.checkoutUrl} className="inline-flex items-center gap-2 rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700">
            <CreditCard className="h-4 w-4" aria-hidden /> Open the card page
          </a>
          <div>
            <button type="button" onClick={cancel} disabled={pending} className="text-xs font-semibold text-rose-700 hover:underline disabled:opacity-60">Cancel and choose another way to pay</button>
          </div>
        </div>
      )}
      {view.status === "pending" && waitedOut && <p className="mt-4 text-xs text-neutral-500">Still waiting. You can leave this page. Your {view.purpose === "order" ? "order" : "booking"} is updated as soon as the payment arrives.</p>}
      {message && <p role="alert" className="mt-3 text-xs font-medium text-rose-700">{message}</p>}

      <div className="mt-6">
        <Link href={view.backTo} className="inline-block rounded-full border border-neutral-200 px-6 py-2.5 text-sm font-semibold hover:bg-neutral-50">
          {view.purpose === "order" ? (done ? "Go to my orders" : "Back to my orders") : done ? "Go to my bookings" : "Back to my bookings"}
        </Link>
      </div>
    </div>
  );
}
