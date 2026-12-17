"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Eye, EyeOff, Lock } from "lucide-react";
import { cancelOrderAction, orderCancelQuoteAction } from "@/app/actions/cancellations";
import { revealBuyerCodeAction } from "@/app/actions/escrow";
import { StatusPill } from "@/components/dashboard/ui";
import PayDialog from "@/components/payments/PayDialog";
import { cn, formatMoney } from "@/lib/utils";
import { formatDate } from "@/lib/farm";
import type { BuyerOrder } from "@/types/orders";

const steps = ["Requested", "Reserved", "Paid", "Received"];

/** What the buyer sees for a paid order: the code to give the seller once the animals have arrived. */
function PaymentPanel({ order }: { order: BuyerOrder }) {
  const payment = order.payment;
  const [code, setCode] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!payment) return null;

  if (payment.state === "held") {
    // The code is fetched from the server only when the buyer asks to see it.
    const toggle = () => {
      if (code) {
        setCode(undefined);
        return;
      }
      startTransition(async () => {
        const result = await revealBuyerCodeAction(order.id);
        if (result.ok) setCode(result.code);
        else setUnavailable(true);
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
      <div className="mt-5 rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-100">
        <p className="flex items-center gap-2 text-sm font-semibold text-sky-900"><Lock className="h-4 w-4" aria-hidden /> Your payment is held safely</p>
        <p className="mt-1 text-sm text-sky-900/80">The seller is not paid yet. When you have received your animal, give them this code. Entering it releases the payment. Never share it before you have the animal.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span aria-label={code ? `Confirmation code ${code.replace(/\D/g, "").split("").join(" ")}` : "Confirmation code hidden"} className="rounded-xl bg-white px-4 py-2 font-mono text-xl font-bold tracking-[0.25em] text-neutral-900 shadow-soft">{code ?? "••• •••"}</span>
          <button type="button" onClick={toggle} disabled={pending} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100 disabled:opacity-60">
            {code ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />} {code ? "Hide" : pending ? "Loading…" : "Show code"}
          </button>
          {code && (
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100">
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />} {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
        {unavailable && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">The code is not available for this payment any more.</p>}
        {payment.note && <p className="mt-2 text-xs font-medium text-amber-800">{payment.note}</p>}
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-2xl bg-primary-50 p-4 text-sm ring-1 ring-primary-100">
      <p className="font-semibold text-primary-900">      {payment.state === "released" ? "Payment released to the seller" : order.cancelFee ? "You cancelled this order" : "Payment refunded to you"}</p>
            {payment.state === "refunded" && order.cancelFee ? (
        <p className="mt-1 text-primary-900/80">
                eFarm kept {formatMoney(order.cancelFee)} as a cancellation fee. The rest of your deposit, {formatMoney(Math.max(0, payment.amount - order.cancelFee))}, is returned to your mobile money.
        </p>
            ) : null}
      {payment.state === "released" && order.animalId && (
        <p className="mt-1 text-primary-900/80">Your animal is now in <Link href={`/dashboard/my-animals/${order.animalId}`} className="font-semibold underline">My animals</Link> with the ID {order.animalId}.</p>
      )}
    </div>
  );
}

/** Tells the buyer what cancelling costs, or why it cannot be done, before anything happens. */
function CancelOrderButton({ number }: { number: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const cancel = () =>
    startTransition(async () => {
      setMessage(undefined);
      const quote = await orderCancelQuoteAction(number);
      if (!quote) return setMessage("This order cannot be cancelled.");
      if (!quote.allowed) return setMessage(quote.reason);
      const warning = quote.deposit > 0
        ? `If you cancel, eFarm keeps ${quote.pct}% of your deposit (${formatMoney(quote.fee)}) and returns ${formatMoney(quote.refund)}. Cancel this order?`
        : "Nothing has been charged. Cancel this order?";
      if (!window.confirm(warning)) return;
      const result = await cancelOrderAction(number);
      if (result.ok) router.refresh();
      else setMessage(result.error);
    });

  return (
    <div className="mt-4">
      <button type="button" onClick={cancel} disabled={pending} className="text-xs font-semibold text-rose-700 hover:underline disabled:opacity-60">{pending ? "Checking…" : "Cancel this order"}</button>
      {message && <p role="alert" className="mt-1 text-xs font-medium text-rose-700">{message}</p>}
    </div>
  );
}

export default function BuyerOrders({ orders, defaultPhone }: { orders: BuyerOrder[]; defaultPhone?: string }) {
  if (orders.length === 0) {
    return <p className="rounded-3xl bg-white p-10 text-center text-sm text-neutral-500 shadow-soft">No orders yet. <Link href="/marketplace" className="font-semibold text-primary-700 hover:underline">Browse animals</Link>.</p>;
  }

  return (
    <ul className="space-y-4">
      {orders.map((o) => {
        const step = o.stage;
        return (
          <li key={o.id} className="bg-white rounded-3xl p-6 shadow-soft">
            <div className="flex flex-wrap items-center gap-4">
              <span className="w-14 h-14 rounded-2xl bg-primary-100 flex items-center justify-center text-3xl">{o.emoji}</span>
              <div className="flex-1 min-w-[10rem]">
                <p className="font-bold text-lg">{o.title} <span className="font-normal text-neutral-500">· {o.type}</span></p>
                <p className="text-sm text-neutral-600">{o.seller} · {o.id} · {formatDate(o.date)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{o.amount ? formatMoney(o.amount) : "Adoption fee"}</p>
                <StatusPill status={o.label} />
              </div>
            </div>

            {o.status !== "Declined" && o.status !== "Cancelled" && o.status !== "Expired" && (
              <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Order progress">
                {steps.map((s, i) => (
                  <li key={s} className="text-xs">
                    <div className={cn("h-1.5 rounded-full", i <= step ? "bg-primary-600" : "bg-neutral-200")} />
                    <p className={cn("mt-2 flex items-center gap-1 font-medium", i <= step ? "text-primary-700" : "text-neutral-400")}>
                      {i <= step && <Check className="w-3 h-3" />} {s}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            <PaymentPanel order={o} />
            {o.payment && o.payment.depositPercent < 100 && o.amount && (
              <p className="mt-3 rounded-2xl bg-neutral-50 px-4 py-3 text-xs text-neutral-600">You paid a {o.payment.depositPercent}% deposit. Pay the other {formatMoney(Math.max(0, o.amount - o.payment.amount))} to the seller in person when you receive your animal.</p>
            )}
            {o.payable && o.amount && (
              <div className="mt-5 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
                <p className="text-sm font-semibold text-amber-900">The seller has reserved this for you. Pay {formatMoney(o.amount)} to confirm it.</p>
                {o.payBy && <p className="mt-1 text-xs font-semibold text-amber-900">Pay by {formatDate(o.payBy.slice(0, 10))}, {new Date(o.payBy).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kigali" })} (Kigali time). After that the reservation is released and the animal goes back on sale.</p>}
                <p className="mt-1 text-xs text-amber-900/80">Pay with MTN or Airtel Mobile Money, or a card. Your money is held safely, and the seller is paid only when you give them your confirmation code.</p>
                <div className="mt-3"><PayDialog purpose="order" reference={o.id} amount={o.amount} title={`${o.title} · ${o.id}`} defaultPhone={defaultPhone} /></div>
              </div>
            )}
            {o.status === "Expired" && <p className="mt-4 rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-700">This reservation was released because it was not paid in time. Nothing was charged. You can request the animal again if it is still listed.</p>}
            {(o.status === "Requested" || o.status === "Approved") && (!o.payment || o.payment.state === "held") && <CancelOrderButton number={o.id} />}
          </li>
        );
      })}
    </ul>
  );
}
