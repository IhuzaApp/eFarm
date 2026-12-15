"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Clock, Eye, Lock, Package, ReceiptText } from "lucide-react";
import { getOrderDetailAction } from "@/app/actions/adminOrders";
import AdminModal from "@/components/admin/AdminModal";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, KpiCard, Panel, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import IdChip from "@/components/registry/IdChip";
import { formatDateTime } from "@/lib/admin";
import { orderStatusLabel, orderStatusTone, type AdminOrderDetail, type AdminOrderRow, type OrderTone } from "@/lib/adminOrders";
import { MAX_CODE_ATTEMPTS } from "@/lib/escrow";
import { formatDate } from "@/lib/farm";
import { cn, formatMoney } from "@/lib/utils";

type Filter = "All" | "Waiting" | "Active" | "Completed" | "Closed" | "Disputed" | "Held";

const kindLabel = { order: "Order", preorder: "Pre-order", adoption: "Adoption" } as const;
const tone = (t: OrderTone): Tone => t;
const dotColor: Record<OrderTone, string> = { info: "bg-sky-500", success: "bg-emerald-500", warning: "bg-amber-500", danger: "bg-rose-500", neutral: "bg-slate-400" };
const payTone: Record<"held" | "released" | "refunded", Tone> = { held: "info", released: "success", refunded: "neutral" };
const payLabel = { held: "Payment held", released: "Payment released", refunded: "Refunded" } as const;

const matches = (o: AdminOrderRow, f: Filter): boolean => {
  switch (f) {
    case "Waiting": return o.status === "requested";
    case "Active": return ["reserved", "confirmed", "dispatched"].includes(o.status);
    case "Completed": return o.status === "delivered";
    case "Closed": return o.status === "cancelled" || o.status === "declined";
    case "Disputed": return o.disputed;
    case "Held": return o.payment === "held";
    default: return true;
  }
};

const filters: { id: Filter; label: string }[] = [
  { id: "All", label: "All" }, { id: "Waiting", label: "Waiting for seller" }, { id: "Active", label: "In progress" }, { id: "Completed", label: "Delivered" },
  { id: "Closed", label: "Closed" }, { id: "Disputed", label: "Disputes" }, { id: "Held", label: "Payment held" },
];

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2 text-sm">
    <dt className="text-slate-500">{label}</dt>
    <dd className="min-w-0 break-words font-medium text-slate-900">{children}</dd>
  </div>
);

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-slate-200 p-4">
    <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
    <dl className="divide-y divide-slate-100">{children}</dl>
  </section>
);

/** One order's details and its activity. It loads when the popup opens, so it is always current. */
function OrderDetailBody({ number }: { number: string }) {
  const [state, setState] = useState<{ order?: AdminOrderDetail; failed?: boolean }>({});

  useEffect(() => {
    let cancelled = false;
    getOrderDetailAction(number)
      .then((r) => { if (!cancelled) setState(r.ok ? { order: r.order } : { failed: true }); })
      .catch(() => { if (!cancelled) setState({ failed: true }); });
    return () => { cancelled = true; };
  }, [number]);

  if (state.failed) return <p role="alert" className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">This order could not be loaded. Close the popup and try again.</p>;
  if (!state.order) {
    return (
      <div aria-busy="true" aria-label="Loading the order" className="space-y-3">
        <div className="h-5 w-1/3 animate-pulse rounded-full bg-slate-100" />
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-100" />)}</div>
        <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  const o = state.order;
  const p = o.payment;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone(orderStatusTone(o.status))}>{orderStatusLabel(o.status)}</Badge>
        <Badge tone="neutral">{kindLabel[o.kind]}</Badge>
        {p && <Badge tone={payTone[p.state]}>{payLabel[p.state]}</Badge>}
        <span className="text-xs text-slate-500">Placed {formatDateTime(o.placedAt)}</span>
      </div>

      {o.disputeNote && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span><span className="font-semibold">Dispute:</span> {o.disputeNote}</span>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Item and price">
          <Fact label="Item">{o.item}</Fact>
          <Fact label="Quantity">{o.quantity.toLocaleString("en-US")} × {formatMoney(o.unitPrice)}</Fact>
          <Fact label="Delivery fee">{formatMoney(o.deliveryFee)}</Fact>
          {o.depositPercent ? <Fact label="Deposit">{o.depositPercent}%</Fact> : null}
          <Fact label="Total"><span className="text-base font-bold">{formatMoney(o.total)}</span></Fact>
        </Card>

        <Card title="Delivery">
          <Fact label="Method">{o.deliveryMethod}</Fact>
          <Fact label="Wanted by">{o.preferredDate ? formatDate(o.preferredDate) : "As soon as possible"}</Fact>
          <Fact label="Notes">{o.deliveryNotes ?? <span className="font-normal text-slate-400">None</span>}</Fact>
          {o.animal && <Fact label="Animal"><span className="inline-flex flex-wrap items-center gap-2"><IdChip id={o.animal.id} /> {o.animal.name}</span></Fact>}
        </Card>

        <Card title="Buyer">
          <Fact label="Name">{o.buyer.name}</Fact>
          <Fact label="Email">{o.buyer.email ?? "-"}</Fact>
          <Fact label="Phone">{o.buyer.phone ?? "-"}</Fact>
          {o.buyer.city && <Fact label="City">{o.buyer.city}</Fact>}
        </Card>

        <Card title="Seller">
          <Fact label="Name">{o.seller.name}{o.seller.kind && <span className="ml-2 text-xs font-normal capitalize text-slate-500">{o.seller.kind}</span>}</Fact>
          {o.seller.place && <Fact label="Place">{o.seller.place}</Fact>}
          {o.seller.contact && <Fact label="Contact">{o.seller.contact.name}</Fact>}
          {o.seller.contact && <Fact label="Email">{o.seller.contact.email ?? "-"}</Fact>}
          {o.seller.contact?.phone && <Fact label="Phone">{o.seller.contact.phone}</Fact>}
        </Card>
      </div>

      <Card title="Payment">
        {p ? (
          <>
            <Fact label="Status"><Badge tone={payTone[p.state]}>{payLabel[p.state]}</Badge></Fact>
            <Fact label="Amount">{formatMoney(p.amount)}</Fact>
            <Fact label="Held since">{formatDateTime(p.heldSince)}</Fact>
            {p.resolvedAt && <Fact label={p.state === "refunded" ? "Refunded" : "Released"}>{formatDateTime(p.resolvedAt)}{p.releasedBy && <span className="ml-2 text-xs font-normal text-slate-500">{p.releasedBy === "admin" ? "by an admin" : "with the buyer's code"}</span>}</Fact>}
            <Fact label="Wrong codes">{p.failedAttempts} of {MAX_CODE_ATTEMPTS}{p.state === "held" && p.failedAttempts >= MAX_CODE_ATTEMPTS && <Badge tone="danger" className="ml-2">Locked</Badge>}</Fact>
            {p.note && <Fact label="Note">{p.note}</Fact>}
            {p.state === "held" && (
              <div className="pt-3">
                <Link href="/admin/finance" className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"><Lock className="h-3.5 w-3.5" aria-hidden /> Release or refund in Finance</Link>
              </div>
            )}
          </>
        ) : (
          <p className="py-2 text-sm text-slate-500">No payment has been made for this order yet.</p>
        )}
      </Card>

      <section aria-label="Activity">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Activity</h3>
        <ol className="space-y-4">
          {o.timeline.map((e, i) => (
            <li key={`${e.at}-${i}`} className="relative flex gap-3 pb-1">
              {i < o.timeline.length - 1 && <span aria-hidden className="absolute left-[5px] top-4 h-full w-px bg-slate-200" />}
              <span aria-hidden className={cn("relative mt-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-white", dotColor[e.tone])} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{e.title}</p>
                {e.detail && <p className="text-sm text-slate-600">{e.detail}</p>}
                <p className="text-xs text-slate-400">{formatDateTime(e.at)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default function AdminOrdersView({ orders }: { orders: AdminOrderRow[] }) {
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [openNumber, setOpenNumber] = useState<string | undefined>();

  const rows = orders.filter((o) => {
    if (!matches(o, filter)) return false;
    const q = search.trim().toLowerCase();
    return !q || `${o.number} ${o.item} ${o.buyer} ${o.seller}`.toLowerCase().includes(q);
  });

  return (
    <>
      <AdminPageHeader title="Orders" description="Every purchase, adoption, batch order and pre-order. Open one to see its details and everything that has happened to it." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Orders" value={orders.length} icon={Package} tone="indigo" />
        <KpiCard label="Waiting for the seller" value={orders.filter((o) => matches(o, "Waiting")).length} icon={Clock} tone="info" />
        <KpiCard label="Payment held" value={orders.filter((o) => matches(o, "Held")).length} hint="Released when the buyer gives their code" icon={Lock} tone="warning" />
        <KpiCard label="Disputes" value={orders.filter((o) => matches(o, "Disputed")).length} icon={AlertTriangle} tone={orders.some((o) => o.disputed) ? "danger" : "neutral"} />
      </div>

      <Panel
        flush
        title="Marketplace orders"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Order view" value={filter} onChange={setFilter} options={filters.map((f) => ({ ...f, count: orders.filter((o) => matches(o, f.id)).length }))} />
            <SearchBox value={search} onChange={setSearch} placeholder="Search orders…" label="Search orders" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Order</th>
                <th className={tableClass.th}>Item</th>
                <th className={tableClass.th}>Buyer</th>
                <th className={tableClass.th}>Seller</th>
                <th className={`${tableClass.th} text-right`}>Qty</th>
                <th className={`${tableClass.th} text-right`}>Total</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && <EmptyRow colSpan={8}>No orders yet. They appear here as soon as a buyer places one.</EmptyRow>}
              {orders.length > 0 && rows.length === 0 && <EmptyRow colSpan={8}>No orders match this view.</EmptyRow>}
              {rows.map((o) => (
                <tr key={o.number} className={tableClass.row}>
                  <td className={`${tableClass.td} whitespace-nowrap`}>
                    <button type="button" onClick={() => setOpenNumber(o.number)} className="text-left font-semibold text-indigo-700 hover:underline">{o.number}</button>
                    <p className="text-xs text-slate-500">{formatDateTime(o.placedAt)}</p>
                  </td>
                  <td className={tableClass.td}>{o.item}<p className="text-xs text-slate-500">{kindLabel[o.kind]}</p></td>
                  <td className={`${tableClass.td} whitespace-nowrap`}>{o.buyer}</td>
                  <td className={tableClass.td}>{o.seller}</td>
                  <td className={`${tableClass.td} text-right tabular-nums`}>{o.quantity.toLocaleString("en-US")}</td>
                  <td className={`${tableClass.td} whitespace-nowrap text-right tabular-nums`}>{formatMoney(o.total)}</td>
                  <td className={tableClass.td}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={tone(orderStatusTone(o.status))}>{orderStatusLabel(o.status)}</Badge>
                      {o.payment === "held" && <Badge tone="warning">Held</Badge>}
                      {o.disputed && <Badge tone="danger">Dispute</Badge>}
                    </div>
                  </td>
                  <td className={tableClass.td}>
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setOpenNumber(o.number)} aria-label={`Track order ${o.number}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <Eye className="h-3.5 w-3.5" aria-hidden /> Track
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <AdminModal open={openNumber !== undefined} onClose={() => setOpenNumber(undefined)} size="lg" title={openNumber ? `Order ${openNumber}` : "Order"} description="Details and activity">
        {openNumber && <OrderDetailBody key={openNumber} number={openNumber} />}
      </AdminModal>

      <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><ReceiptText className="h-3.5 w-3.5" aria-hidden /> Buyers pay through our payment gateways (MTN, Airtel or card). The money is held until the buyer gives the seller their confirmation code.</p>
    </>
  );
}
