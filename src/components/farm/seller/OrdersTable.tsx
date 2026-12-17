"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { decideOrderAction } from "@/app/actions/orders";
import { Card } from "@/components/dashboard/ui";
import PaymentCell from "@/components/escrow/PaymentCell";
import { EmptyState } from "@/components/farm/StateViews";
import { deliveryLabels, formatDate, orderTotals } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";
import type { Payment, SellerOrder, SellerOrderStatus } from "@/types/orders";

const statusTints: Record<SellerOrderStatus, string> = {
  Requested: "bg-sky-100 text-sky-700",
  Reserved: "bg-amber-100 text-amber-700",
  Confirmed: "bg-primary-100 text-primary-700",
  Dispatched: "bg-violet-100 text-violet-700",
  Delivered: "bg-neutral-100 text-neutral-700",
  Cancelled: "bg-neutral-200 text-neutral-700",
  Declined: "bg-rose-100 text-rose-700",
  Expired: "bg-neutral-200 text-neutral-700",
};

/** What the seller sees. A new request is "To review", and a reserved order is waiting for the buyer to pay. */
const statusText: Record<SellerOrderStatus, string> = {
  Requested: "To review", Reserved: "Waiting for payment", Confirmed: "Paid", Dispatched: "Dispatched", Delivered: "Delivered", Cancelled: "Cancelled", Declined: "Declined", Expired: "Expired, not paid",
};

const filters: ("All" | SellerOrderStatus)[] = ["All", "Requested", "Reserved", "Confirmed", "Dispatched", "Delivered", "Cancelled", "Declined", "Expired"];

const paymentNote = (depositPercent: number | undefined, payment: Payment | null): string => {
  if (payment?.state === "held") return "Paid, held until the buyer's code";
  if (payment?.state === "released") return "Paid to your wallet";
  if (payment?.state === "refunded") return "Refunded to the buyer";
  return depositPercent ? `${depositPercent}% deposit due` : "Payment not collected";
};

const stockMessage = "There is not enough stock to reserve this order.";

export default function OrdersTable({ rows, showListing = true }: { rows: SellerOrder[]; showListing?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filter, setFilter] = useState<"All" | SellerOrderStatus>("All");
  const [error, setError] = useState<string | undefined>();

  const visible = rows.filter((r) => filter === "All" || r.status === filter);

  const decide = (id: string, decision: "reserve" | "decline") => {
    setError(undefined);
    startTransition(async () => {
      const result = await decideOrderAction(id, decision);
      if (result === "not-enough-stock") setError(stockMessage);
      else if (result === "already-reserved") setError("Another buyer already holds this animal. It is available again if they do not pay in time.");
      else if (result === "not-actionable") setError("This order has already been handled.");
      router.refresh();
    });
  };

  if (rows.length === 0) return <EmptyState emoji="📦" title="No orders yet" text="Orders and pre-order reservations will appear here." />;

  const actions = (o: SellerOrder, layout: "icons" | "buttons") =>
    o.status === "Requested" && (
      layout === "icons" ? (
        <div className="flex gap-2">
          <button disabled={pending} onClick={() => decide(o.id, "reserve")} aria-label={`Reserve ${o.id}`} className="w-9 h-9 rounded-full bg-primary-600 text-white flex items-center justify-center hover:bg-primary-700 transition-colors disabled:opacity-60"><Check className="w-4 h-4" /></button>
          <button disabled={pending} onClick={() => decide(o.id, "decline")} aria-label={`Decline ${o.id}`} className="w-9 h-9 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center hover:bg-rose-200 transition-colors disabled:opacity-60"><X className="w-4 h-4" /></button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button disabled={pending} onClick={() => decide(o.id, "reserve")} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary-600 text-sm font-semibold text-white active:bg-primary-700 disabled:opacity-60"><Check className="w-4 h-4" /> Reserve</button>
          <button disabled={pending} onClick={() => decide(o.id, "decline")} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-rose-100 text-sm font-semibold text-rose-700 active:bg-rose-200 disabled:opacity-60"><X className="w-4 h-4" /> Decline</button>
        </div>
      )
    );

  return (
    <Card>
      <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1" role="tablist" aria-label="Order status">
        {filters.map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold border transition-colors", filter === f ? "bg-primary-600 border-primary-600 text-white" : "bg-white border-neutral-200 hover:border-primary-300")}>
            {f === "All" ? f : statusText[f]}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No orders in this view.</p>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {visible.map((o) => {
              const { total } = orderTotals(o.unitPrice, o.quantity, o.deliveryFee);
              return (
                <li key={o.id} className="rounded-2xl border border-neutral-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">{o.id}</p>
                      <p className="text-xs text-neutral-500">{formatDate(o.date)} · {o.kind === "preorder" ? "Pre-order" : o.kind === "adoption" ? "Adoption" : "Order"}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", statusTints[o.status])}>{statusText[o.status]}</span>
                  </div>
                  {showListing && <Link href={`/farm/${o.listingId}`} className="mt-2 block font-medium text-primary-700">{o.listingTitle}</Link>}
                  <p className="mt-1 text-sm text-neutral-700">{o.buyer} · {o.quantity.toLocaleString("en-US")} {o.quantity === 1 ? "animal" : "animals"}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-neutral-50 p-3 text-sm">
                    <div><dt className="text-xs text-neutral-500">Delivery</dt><dd className="font-medium">{deliveryLabels[o.delivery].title}</dd></div>
                    <div><dt className="text-xs text-neutral-500">Wanted by</dt><dd className="font-medium">{o.preferredDate ? formatDate(o.preferredDate) : "As soon as possible"}</dd></div>
                    <div className="col-span-2 flex items-end justify-between gap-3">
                      <div><dt className="text-xs text-neutral-500">Total</dt><dd className="text-lg font-bold">{formatMoney(total)}</dd></div>
                      <p className="text-right text-xs text-neutral-500">{paymentNote(o.depositPercent, o.payment)}</p>
                    </div>
                  </dl>
                  <div className="mt-3"><PaymentCell orderId={o.id} payment={o.payment} /></div>
                  {actions(o, "buttons")}
                </li>
              );
            })}
          </ul>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-500">
                  <th className="pb-3 pr-4 font-medium">Order</th>
                  {showListing && <th className="pb-3 pr-4 font-medium">Listing</th>}
                  <th className="pb-3 pr-4 font-medium">Buyer</th>
                  <th className="pb-3 pr-4 font-medium text-right">Qty</th>
                  <th className="pb-3 pr-4 font-medium">Delivery</th>
                  <th className="pb-3 pr-4 font-medium">Wanted by</th>
                  <th className="pb-3 pr-4 font-medium text-right">Total</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Payment</th>
                  <th className="pb-3 font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {visible.map((o) => {
                  const { total } = orderTotals(o.unitPrice, o.quantity, o.deliveryFee);
                  return (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <p className="font-semibold">{o.id}</p>
                        <p className="text-xs text-neutral-500">{formatDate(o.date)} · {o.kind === "preorder" ? "Pre-order" : o.kind === "adoption" ? "Adoption" : "Order"}</p>
                      </td>
                      {showListing && <td className="py-3 pr-4"><Link href={`/farm/${o.listingId}`} className="font-medium text-primary-700 hover:underline">{o.listingTitle}</Link></td>}
                      <td className="py-3 pr-4 whitespace-nowrap">{o.buyer}</td>
                      <td className="py-3 pr-4 text-right">{o.quantity.toLocaleString("en-US")}</td>
                      <td className="py-3 pr-4 whitespace-nowrap">{deliveryLabels[o.delivery].title}</td>
                      <td className="py-3 pr-4 whitespace-nowrap">{o.preferredDate ? formatDate(o.preferredDate) : <span className="text-neutral-500">As soon as possible</span>}</td>
                      <td className="py-3 pr-4 text-right whitespace-nowrap">
                        <p className="font-semibold">{formatMoney(total)}</p>
                        <p className="text-xs text-neutral-500">{paymentNote(o.depositPercent, o.payment)}</p>
                      </td>
                      <td className="py-3 pr-4"><span className={cn("inline-block rounded-full px-3 py-1 text-xs font-semibold", statusTints[o.status])}>{statusText[o.status]}</span></td>
                      <td className="py-3 pr-4 min-w-[11rem]"><PaymentCell orderId={o.id} payment={o.payment} /></td>
                      <td className="py-3">{actions(o, "icons")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="mt-4 text-xs text-neutral-500">When a buyer pays (MTN Mobile Money or card), the money is held until you enter the code they give you after receiving the animals.</p>
    </Card>
  );
}
