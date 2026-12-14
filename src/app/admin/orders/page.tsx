"use client";

import { useState } from "react";
import { Check, Flag, ShieldCheck, X } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { adminOrders, type AdminOrder } from "@/data/admin";
import { formatDate } from "@/lib/farm";
import { useAdminStore } from "@/store/admin";

type Filter = "All" | "Waiting" | "Pets" | "Farm" | "Disputes";

const statusTone = (status: string): Tone => {
  switch (status) {
    case "Completed":
    case "Delivered":
      return "success";
    case "Requested":
      return "info";
    case "Cancelled":
    case "Declined":
      return "neutral";
    default:
      return "indigo";
  }
};

export default function AdminOrdersPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);

  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const statusOf = (o: AdminOrder): string => decisions[`orderq:${o.id}`] ?? o.status;
  const disputed = (o: AdminOrder): boolean => decisions[`order:${o.id}`] === "Disputed" || (Boolean(o.dispute) && decisions[`order:${o.id}`] !== "Resolved");
  const matches = (o: AdminOrder, f: Filter): boolean => f === "All" || (f === "Pets" ? o.kind === "Pet" : f === "Farm" ? o.kind === "Farm" : f === "Waiting" ? statusOf(o) === "Requested" : disputed(o));

  const rows = adminOrders.filter((o) => {
    if (!matches(o, filter)) return false;
    const q = search.trim().toLowerCase();
    return !q || `${o.id} ${o.item} ${o.buyer} ${o.seller}`.toLowerCase().includes(q);
  });

  const act = (o: AdminOrder, value: "Disputed" | "Resolved") =>
    decide(`order:${o.id}`, value, { action: value === "Disputed" ? "Marked order as disputed" : "Resolved order dispute", target: `${o.id}, ${o.item}`, area: "Orders" });

  const process = (o: AdminOrder, value: "Approved" | "Declined") =>
    decide(`orderq:${o.id}`, value, { action: value === "Approved" ? "Approved order" : "Declined order", target: `${o.id}, ${o.item}`, area: "Orders" });

  return (
    <>
      <AdminPageHeader title="Orders" description="Every purchase, adoption, batch order and pre-order across the marketplace. Step in when something goes wrong." />
      <DemoNotice>Sample orders. Online payments are not enabled yet, so no money has been collected on any of these.</DemoNotice>

      <Panel
        flush
        title="Marketplace orders"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Order type" value={filter} onChange={setFilter} options={(["All", "Waiting", "Pets", "Farm", "Disputes"] as Filter[]).map((id) => ({ id, label: id === "Farm" ? "Farm animals" : id === "Waiting" ? "Waiting for approval" : id, count: adminOrders.filter((o) => matches(o, id)).length }))} />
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
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={8}>No orders match this view.</EmptyRow>}
              {rows.map((o) => {
                const isDisputed = disputed(o);
                return (
                  <tr key={o.id} className={tableClass.row}>
                    <td className={`${tableClass.td} whitespace-nowrap`}><p className="font-semibold text-slate-900">{o.id}</p><p className="text-xs text-slate-500">{formatDate(o.date)}</p></td>
                    <td className={tableClass.td}>{o.item}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{o.buyer}</td>
                    <td className={tableClass.td}>{o.seller}</td>
                    <td className={`${tableClass.td} text-right`}>{o.quantity.toLocaleString("en-US")}</td>
                    <td className={`${tableClass.td} text-right whitespace-nowrap`}>{o.total}</td>
                    <td className={tableClass.td}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={statusTone(statusOf(o))}>{statusOf(o)}</Badge>
                        {isDisputed && <Badge tone="danger">Dispute</Badge>}
                      </div>
                      {isDisputed && o.dispute && <p className="mt-1 max-w-56 text-xs text-rose-600">{o.dispute}</p>}
                    </td>
                    <td className={tableClass.td}>
                      <div className="flex flex-wrap justify-end gap-2">
                        {statusOf(o) === "Requested" && (<>
                          <RowAction tone="approve" icon={Check} label="Approve" onClick={() => process(o, "Approved")} />
                          <RowAction tone="danger" icon={X} label="Decline" onClick={() => process(o, "Declined")} />
                        </>)}
                        {isDisputed
                          ? <RowAction tone="approve" icon={ShieldCheck} label="Resolve" onClick={() => act(o, "Resolved")} />
                          : <RowAction tone="warn" icon={Flag} label="Dispute" onClick={() => act(o, "Disputed")} />}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
