"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Ban, Check, RotateCcw, X } from "lucide-react";
import { setSellerStatusAction } from "@/app/actions/adminData";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { RowProblem, useAdminAction } from "@/components/admin/useAdminAction";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { AdminSellerRow, SellerState } from "@/types/adminData";

type Filter = "All" | SellerState;

const statusTone: Record<SellerState, Tone> = { pending: "warning", verified: "success", rejected: "neutral", suspended: "danger" };
const filterLabel: Record<Filter, string> = { All: "All", pending: "Pending", verified: "Verified", rejected: "Rejected", suspended: "Suspended" };
const kindLabel: Record<string, string> = { individual: "Individual", breeder: "Breeder", farm: "Farm or hatchery", rescue: "Shelter or rescue" };

export default function SellersView({ sellers }: { sellers: AdminSellerRow[] }) {
  const { run, pending, problem } = useAdminAction();
  const [filter, setFilter] = useState<Filter>("pending");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: sellers.length, pending: 0, verified: 0, rejected: 0, suspended: 0 };
    for (const s of sellers) c[s.status] += 1;
    return c;
  }, [sellers]);

  const q = search.trim().toLowerCase();
  const rows = sellers.filter((s) => (filter === "All" || s.status === filter) && (!q || `${s.name} ${s.city} ${s.kind} ${s.email}`.toLowerCase().includes(q)));
  const act = (s: AdminSellerRow, status: SellerState) => run(s.id, () => setSellerStatusAction(s.id, status));

  return (
    <>
      <AdminPageHeader title="Sellers" description="Review verification requests from breeders, shelters, farms and individuals. Click a seller to see their ID, selfie and documents. Only verified sellers get their animals listed in the marketplace." />

      <Panel
        flush
        title="Seller verification"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter>
              label="Seller status"
              value={filter}
              onChange={setFilter}
              options={(["pending", "verified", "rejected", "suspended", "All"] as Filter[]).map((id) => ({ id, label: filterLabel[id], count: counts[id] }))}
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
                <th className={tableClass.th}>Contact</th>
                <th className={tableClass.th}>City</th>
                <th className={tableClass.th}>Joined</th>
                <th className={cn(tableClass.th, "text-right")}>Listings</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={7}>No sellers match this view.</EmptyRow>}
              {rows.map((s) => (
                <Fragment key={s.id}>
                  <tr className={tableClass.row}>
                    <td className={tableClass.td}><Link href={`/admin/sellers/${s.id}`} className="block font-semibold text-slate-900 underline-offset-2 hover:underline">{s.name}</Link><span className="block text-xs text-slate-500">{kindLabel[s.kind] ?? s.kind}</span></td>
                    <td className={tableClass.td}><span className="block">{s.email}</span>{s.phone && <span className="block text-xs text-slate-500">{s.phone}</span>}</td>
                    <td className={tableClass.td}>{s.city || "Not given"}</td>
                    <td className={cn(tableClass.td, "whitespace-nowrap")}>{formatDate(s.submitted.slice(0, 10))}</td>
                    <td className={cn(tableClass.td, "text-right")}>{s.listings}</td>
                    <td className={tableClass.td}><Badge tone={statusTone[s.status]}>{filterLabel[s.status]}</Badge></td>
                    <td className={tableClass.td}>
                      <div className={cn("flex justify-end gap-2", pending && "pointer-events-none opacity-60")}>
                        {s.status === "pending" && (<>
                          <RowAction tone="approve" icon={Check} label="Verify" onClick={() => act(s, "verified")} />
                          <RowAction tone="danger" icon={X} label="Reject" onClick={() => act(s, "rejected")} />
                        </>)}
                        {s.status === "verified" && <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => act(s, "suspended")} />}
                        {s.status === "suspended" && <RowAction tone="approve" icon={RotateCcw} label="Reinstate" onClick={() => act(s, "verified")} />}
                        {s.status === "rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => act(s, "pending")} />}
                      </div>
                    </td>
                  </tr>
                  {problem?.id === s.id && <RowProblem colSpan={7} message={problem.message} />}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
