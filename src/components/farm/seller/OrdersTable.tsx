"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { Card } from "@/components/dashboard/ui";
import PaymentCell from "@/components/escrow/PaymentCell";
import { EmptyState } from "@/components/farm/StateViews";
import { getEscrow, type EscrowStatus } from "@/data/escrow";
import { deliveryLabels, formatDate, orderTotals } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";
import { escrowStatusOf, useAdminStore } from "@/store/admin";
import type { FarmOrder, FarmOrderStatus } from "@/types/farm";

export interface OrderRow {
  order: FarmOrder;
  listingTitle: string;
}

const statusTints: Record<FarmOrderStatus, string> = {
  Requested: "bg-sky-100 text-sky-700",
  Reserved: "bg-amber-100 text-amber-700",
  Confirmed: "bg-primary-100 text-primary-700",
  Dispatched: "bg-violet-100 text-violet-700",
  Delivered: "bg-neutral-100 text-neutral-700",
  Cancelled: "bg-rose-100 text-rose-700",
};

const filters: ("All" | FarmOrderStatus)[] = ["All", "Requested", "Reserved", "Confirmed", "Dispatched", "Delivered", "Cancelled"];

const paymentNote = (depositPercent: number | undefined, payment: EscrowStatus | undefined): string => {
  if (payment === "Held") return "Paid, held until the buyer's code";
  if (payment === "Released") return "Paid to your wallet";
  if (payment === "Refunded") return "Refunded to the buyer";
  return depositPercent ? `${depositPercent}% deposit due` : "Payment not collected";
};

export default function OrdersTable({ rows, showListing = true }: { rows: OrderRow[]; showListing?: boolean }) {
  const [filter, setFilter] = useState<"All" | FarmOrderStatus>("All");
  const [overrides, setOverrides] = useState<Record<string, FarmOrderStatus>>({});

  const decisions = useAdminStore((s) => s.decisions);

  const paymentOf = (o: FarmOrder): EscrowStatus | undefined => {
    const record = getEscrow(o.id);
    return record ? escrowStatusOf(decisions, record) : undefined;
  };
  // Once the buyer's code releases the payment, the animals have been received.
  const statusOf = (o: FarmOrder): FarmOrderStatus => (paymentOf(o) === "Released" ? "Delivered" : (overrides[o.id] ?? o.status));
  const visible = rows.filter((r) => filter === "All" || statusOf(r.order) === filter);

  const decide = (id: string, status: FarmOrderStatus) => setOverrides((s) => ({ ...s, [id]: status }));

  if (rows.length === 0) return <EmptyState emoji="📦" title="No orders yet" text="Orders and pre-order reservations will appear here." />;

  return (
    <Card>
      <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1" role="tablist" aria-label="Order status">
        {filters.map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold border transition-colors", filter === f ? "bg-primary-600 border-primary-600 text-white" : "bg-white border-neutral-200 hover:border-primary-300")}>
            {f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No {filter.toLowerCase()} orders.</p>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {visible.map(({ order: o, listingTitle }) => {
              const status = statusOf(o);
              const { total } = orderTotals(o.unitPrice, o.quantity, o.deliveryFee);
              return (
                <li key={o.id} className="rounded-2xl border border-neutral-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">{o.id}</p>
                      <p className="text-xs text-neutral-500">{formatDate(o.date)} · {o.kind === "preorder" ? "Pre-order" : "Order"}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", statusTints[status])}>{status}</span>
                  </div>
                  {showListing && <Link href={`/seller/farm/${o.listingId}`} className="mt-2 block font-medium text-primary-700">{listingTitle}</Link>}
                  <p className="mt-1 text-sm text-neutral-700">{o.buyer} · {o.quantity.toLocaleString("en-US")} {o.quantity === 1 ? "animal" : "animals"}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-neutral-50 p-3 text-sm">
                    <div><dt className="text-xs text-neutral-500">Delivery</dt><dd className="font-medium">{deliveryLabels[o.delivery].title}</dd></div>
                    <div><dt className="text-xs text-neutral-500">Wanted by</dt><dd className="font-medium">{o.preferredDate ? formatDate(o.preferredDate) : "As soon as possible"}</dd></div>
                    <div className="col-span-2 flex items-end justify-between gap-3">
                      <div><dt className="text-xs text-neutral-500">Total</dt><dd className="text-lg font-bold">{formatMoney(total)}</dd></div>
                      <p className="text-right text-xs text-neutral-500">{paymentNote(o.depositPercent, paymentOf(o))}</p>
                    </div>
                  </dl>
                  <div className="mt-3"><PaymentCell orderId={o.id} /></div>
                  {status === "Requested" && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button onClick={() => decide(o.id, "Reserved")} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary-600 text-sm font-semibold text-white active:bg-primary-700"><Check className="w-4 h-4" /> Reserve</button>
                      <button onClick={() => decide(o.id, "Cancelled")} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-rose-100 text-sm font-semibold text-rose-700 active:bg-rose-200"><X className="w-4 h-4" /> Decline</button>
                    </div>
                  )}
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
              {visible.map(({ order: o, listingTitle }) => {
                const status = statusOf(o);
                const { total } = orderTotals(o.unitPrice, o.quantity, o.deliveryFee);
                return (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <p className="font-semibold">{o.id}</p>
                      <p className="text-xs text-neutral-500">{formatDate(o.date)} · {o.kind === "preorder" ? "Pre-order" : "Order"}</p>
                    </td>
                    {showListing && <td className="py-3 pr-4"><Link href={`/seller/farm/${o.listingId}`} className="font-medium text-primary-700 hover:underline">{listingTitle}</Link></td>}
                    <td className="py-3 pr-4 whitespace-nowrap">{o.buyer}</td>
                    <td className="py-3 pr-4 text-right">{o.quantity.toLocaleString("en-US")}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{deliveryLabels[o.delivery].title}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{o.preferredDate ? formatDate(o.preferredDate) : <span className="text-neutral-500">As soon as possible</span>}</td>
                    <td className="py-3 pr-4 text-right whitespace-nowrap">
                      <p className="font-semibold">{formatMoney(total)}</p>
                      <p className="text-xs text-neutral-500">{paymentNote(o.depositPercent, paymentOf(o))}</p>
                    </td>
                    <td className="py-3 pr-4"><span className={cn("inline-block rounded-full px-3 py-1 text-xs font-semibold", statusTints[status])}>{status}</span></td>
                    <td className="py-3 pr-4 min-w-[11rem]"><PaymentCell orderId={o.id} /></td>
                    <td className="py-3">
                      {status === "Requested" && (
                        <div className="flex gap-2">
                          <button onClick={() => decide(o.id, "Reserved")} aria-label={`Reserve ${o.id}`} className="w-9 h-9 rounded-full bg-primary-600 text-white flex items-center justify-center hover:bg-primary-700 transition-colors"><Check className="w-4 h-4" /></button>
                          <button onClick={() => decide(o.id, "Cancelled")} aria-label={`Decline ${o.id}`} className="w-9 h-9 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center hover:bg-rose-200 transition-colors"><X className="w-4 h-4" /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
      <p className="mt-4 text-xs text-neutral-500">Sample data. Reserving or declining here updates this view only. Online payments are not enabled yet, so no money has been collected. When a buyer pays, the money is held until you enter the code they give you after receiving the animals.</p>
    </Card>
  );
}
