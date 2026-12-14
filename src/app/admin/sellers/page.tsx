"use client";

import { useMemo, useState } from "react";
import { Ban, Check, ChevronDown, FileText, RotateCcw, X } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { adminSellers, type AdminSeller, type SellerStatus } from "@/data/admin";
import { formatDate } from "@/lib/farm";
import { marketItems } from "@/lib/market";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";

type Filter = "All" | SellerStatus;

const statusTone: Record<SellerStatus, Tone> = { Pending: "warning", Verified: "success", Rejected: "neutral", Suspended: "danger" };

const listingCount = (name: string): number =>
  marketItems.filter((i) => (i.kind === "pet" ? i.pet.seller.name : i.listing.farm.name) === name).length;

export default function AdminSellersPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);

  const [filter, setFilter] = useState<Filter>("Pending");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const statusOf = (s: AdminSeller): SellerStatus => (decisions[`seller:${s.id}`] as SellerStatus | undefined) ?? s.status;

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: adminSellers.length, Pending: 0, Verified: 0, Rejected: 0, Suspended: 0 };
    for (const s of adminSellers) c[(decisions[`seller:${s.id}`] as SellerStatus | undefined) ?? s.status] += 1;
    return c;
  }, [decisions]);

  const rows = adminSellers.filter((s) => {
    if (filter !== "All" && statusOf(s) !== filter) return false;
    const q = search.trim().toLowerCase();
    return !q || `${s.name} ${s.city} ${s.kind}`.toLowerCase().includes(q);
  });

  const act = (s: AdminSeller, status: SellerStatus, action: string) => decide(`seller:${s.id}`, status, { action, target: s.name, area: "Sellers" });

  return (
    <>
      <AdminPageHeader title="Sellers" description="Review verification requests from breeders, shelters, farms and individuals. Only verified sellers can publish listings." />
      <DemoNotice />

      <Panel
        flush
        title="Seller verification"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter>
              label="Seller status"
              value={filter}
              onChange={setFilter}
              options={(["Pending", "Verified", "Rejected", "Suspended", "All"] as Filter[]).map((id) => ({ id, label: id, count: counts[id] }))}
            />
            <SearchBox value={search} onChange={setSearch} placeholder="Search sellers…" label="Search sellers" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Seller</th>
                <th className={tableClass.th}>City</th>
                <th className={tableClass.th}>Submitted</th>
                <th className={cn(tableClass.th, "text-right")}>Listings</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={6}>No sellers match this view.</EmptyRow>}
              {rows.map((s) => {
                const status = statusOf(s);
                const open = expanded === s.id;
                return (
                  <FragmentRow key={s.id}>
                    <tr className={tableClass.row}>
                      <td className={tableClass.td}>
                        <button type="button" onClick={() => setExpanded(open ? null : s.id)} aria-expanded={open} className="flex items-center gap-2 text-left">
                          <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform", open && "rotate-180")} aria-hidden />
                          <span><span className="block font-semibold text-slate-900">{s.name}</span><span className="block text-xs text-slate-500">{s.kind}</span></span>
                        </button>
                      </td>
                      <td className={tableClass.td}>{s.city}</td>
                      <td className={cn(tableClass.td, "whitespace-nowrap")}>{formatDate(s.submitted)}</td>
                      <td className={cn(tableClass.td, "text-right")}>{listingCount(s.name)}</td>
                      <td className={tableClass.td}><Badge tone={statusTone[status]}>{status}</Badge></td>
                      <td className={tableClass.td}>
                        <div className="flex justify-end gap-2">
                          {status === "Pending" && (<>
                            <RowAction tone="approve" icon={Check} label="Verify" onClick={() => act(s, "Verified", "Verified seller")} />
                            <RowAction tone="danger" icon={X} label="Reject" onClick={() => act(s, "Rejected", "Rejected seller")} />
                          </>)}
                          {status === "Verified" && <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => act(s, "Suspended", "Suspended seller")} />}
                          {status === "Suspended" && <RowAction tone="approve" icon={RotateCcw} label="Reinstate" onClick={() => act(s, "Verified", "Reinstated seller")} />}
                          {status === "Rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => act(s, "Pending", "Reopened seller application")} />}
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={6} className="px-4 py-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted documents</p>
                              <ul className="mt-2 space-y-1.5">
                                {s.documents.map((d) => <li key={d} className="flex items-center gap-2 text-sm text-slate-700"><FileText className="w-4 h-4 text-slate-400" aria-hidden /> {d}</li>)}
                              </ul>
                            </div>
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Notes</p>
                              <p className="mt-2 text-sm text-slate-700">{s.note ?? "No notes."}</p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

// A <tbody>-safe fragment wrapper so each seller can render a row plus an optional detail row.
function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
