"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Eye, EyeOff, Lock } from "lucide-react";
import { StatusPill } from "@/components/dashboard/ui";
import { orderSteps, orders, type OrderStatus } from "@/data/dashboard";
import { formatCode, getEscrow } from "@/data/escrow";
import { cn } from "@/lib/utils";
import { escrowStatusOf, useAdminStore } from "@/store/admin";

/** What the buyer sees for a paid order: the code to give the seller once the animals have arrived. */
function PaymentPanel({ orderId }: { orderId: string }) {
  const decisions = useAdminStore((s) => s.decisions);
  const record = getEscrow(orderId);
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!record) return null;
  const status = escrowStatusOf(decisions, record);

  if (status === "Held") {
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(formatCode(record.code));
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
          <span aria-label={shown ? `Confirmation code ${record.code.split("").join(" ")}` : "Confirmation code hidden"} className="rounded-xl bg-white px-4 py-2 font-mono text-xl font-bold tracking-[0.25em] text-neutral-900 shadow-soft">{shown ? formatCode(record.code) : "••• •••"}</span>
          <button type="button" onClick={() => setShown(!shown)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100">
            {shown ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />} {shown ? "Hide" : "Show code"}
          </button>
          {shown && (
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-sky-900 hover:bg-sky-100">
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />} {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
        {record.note && <p className="mt-2 text-xs font-medium text-amber-800">{record.note}</p>}
        <p className="mt-3 text-xs text-sky-900/70">Demo: no real money has moved. Online payments are not enabled yet.</p>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-2xl bg-primary-50 p-4 text-sm ring-1 ring-primary-100">
      <p className="font-semibold text-primary-900">{status === "Released" ? "Payment released to the seller" : "Payment refunded to you"}</p>
      {status === "Released" && record.transfer && (
        <p className="mt-1 text-primary-900/80">Your animal is now in <Link href="/dashboard/my-animals" className="font-semibold underline">My animals</Link> with the ID {record.transfer.animalId}.</p>
      )}
    </div>
  );
}

export default function BuyerOrders() {
  const decisions = useAdminStore((s) => s.decisions);

  const statusFor = (id: string, status: OrderStatus): OrderStatus => {
    const record = getEscrow(id);
    return record && status !== "Declined" && escrowStatusOf(decisions, record) === "Released" ? "Completed" : status;
  };

  return (
    <ul className="space-y-4">
      {orders.map((o) => {
        const status = statusFor(o.id, o.status);
        const step = orderSteps.indexOf(status);
        return (
          <li key={o.id} className="bg-white rounded-3xl p-6 shadow-soft">
            <div className="flex flex-wrap items-center gap-4">
              <span className="w-14 h-14 rounded-2xl bg-primary-100 flex items-center justify-center text-3xl">{o.emoji}</span>
              <div className="flex-1 min-w-[10rem]">
                <p className="font-bold text-lg">{o.petName} <span className="font-normal text-neutral-500">· {o.type}</span></p>
                <p className="text-sm text-neutral-600">{o.seller} · {o.id} · {o.date}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{o.amount ? `$${o.amount.toLocaleString()}` : "Adoption fee"}</p>
                <StatusPill status={status} />
              </div>
            </div>

            {status !== "Declined" && (
              <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Order progress">
                {orderSteps.map((s, i) => (
                  <li key={s} className="text-xs">
                    <div className={cn("h-1.5 rounded-full", i <= step ? "bg-primary-600" : "bg-neutral-200")} />
                    <p className={cn("mt-2 flex items-center gap-1 font-medium", i <= step ? "text-primary-700" : "text-neutral-400")}>
                      {i <= step && <Check className="w-3 h-3" />} {s}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            <PaymentPanel orderId={o.id} />
          </li>
        );
      })}
    </ul>
  );
}
