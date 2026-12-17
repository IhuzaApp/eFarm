"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, Flag, RotateCcw, Trash2 } from "lucide-react";
import { setListingStatusAction } from "@/app/actions/adminData";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { RowProblem, useAdminAction } from "@/components/admin/useAdminAction";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { AdminListingRow, ListingState } from "@/types/adminData";

type Filter = "Needs review" | "Active" | "Removed" | "All";

const statusTone: Record<ListingState, Tone> = { active: "success", pending_review: "warning", flagged: "danger", removed: "neutral", sold: "neutral", draft: "neutral" };
const statusLabel: Record<ListingState, string> = { active: "Active", pending_review: "Pending review", flagged: "Flagged", removed: "Removed", sold: "Sold", draft: "Draft" };
const typeOptions = ["All types", "For sale", "Adoption", "Batch", "Upcoming"] as const;

const matches = (l: AdminListingRow, f: Filter): boolean =>
  f === "All" || (f === "Needs review" ? l.status === "pending_review" || l.status === "flagged" : f === "Active" ? l.status === "active" : l.status === "removed");

export default function ListingsView({ listings }: { listings: AdminListingRow[] }) {
  const { run, pending, problem } = useAdminAction();
  const [filter, setFilter] = useState<Filter>("Needs review");
  const [type, setType] = useState<(typeof typeOptions)[number]>("All types");
  const [search, setSearch] = useState("");

  const q = search.trim().toLowerCase();
  const rows = listings.filter((l) => matches(l, filter) && (type === "All types" || l.typeLabel === type) && (!q || `${l.title} ${l.seller}`.toLowerCase().includes(q)));
  const act = (l: AdminListingRow, status: ListingState) => run(l.id, () => setListingStatusAction(l.id, status));

  return (
    <>
      <AdminPageHeader title="Listings" description="Handle flagged listings and remove anything that breaks the rules. Listings go live when you verify the animal, so most arrive here already approved. Pets and farm animals are reviewed together." />

      <Panel
        flush
        title="Listing moderation"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter>
              label="Listing status"
              value={filter}
              onChange={setFilter}
              options={(["Needs review", "Active", "Removed", "All"] as Filter[]).map((id) => ({ id, label: id, count: listings.filter((l) => matches(l, id)).length }))}
            />
            <select value={type} onChange={(e) => setType(e.target.value as (typeof typeOptions)[number])} aria-label="Listing type" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {typeOptions.map((t) => <option key={t}>{t}</option>)}
            </select>
            <SearchBox value={search} onChange={setSearch} placeholder="Search listings…" label="Search listings" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Listing</th>
                <th className={tableClass.th}>Seller</th>
                <th className={tableClass.th}>Price</th>
                <th className={tableClass.th}>Listed</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={6}>No listings match this view.</EmptyRow>}
              {rows.map((l) => (
                <Fragment key={l.id}>
                  <tr className={tableClass.row}>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900">{l.title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><Badge tone="indigo">{l.typeLabel}</Badge> {l.isPet ? "Pet" : "Farm animal"}</p>
                    </td>
                    <td className={tableClass.td}>{l.seller}</td>
                    <td className={tableClass.td}>{l.price}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(l.submitted.slice(0, 10))}</td>
                    <td className={tableClass.td}>
                      <Badge tone={statusTone[l.status]}>{statusLabel[l.status]}</Badge>
                      {l.flag && l.status === "flagged" && <p className="mt-1 max-w-56 text-xs text-rose-600">{l.flag}</p>}
                    </td>
                    <td className={tableClass.td}>
                      <div className={cn("flex flex-wrap justify-end gap-2", pending && "pointer-events-none opacity-60")}>
                        {(l.status === "pending_review" || l.status === "flagged") && <RowAction tone="approve" icon={Check} label="Approve" onClick={() => act(l, "active")} />}
                        {l.status === "active" && <RowAction tone="warn" icon={Flag} label="Flag" onClick={() => act(l, "flagged")} />}
                        {l.status !== "removed" && l.status !== "sold" && <RowAction tone="danger" icon={Trash2} label="Remove" onClick={() => act(l, "removed")} />}
                        {l.status === "removed" && <RowAction icon={RotateCcw} label="Restore" onClick={() => act(l, "active")} />}
                        {l.status === "active" && (
                          <Link href={l.href} aria-label={`View ${l.title} on the public site`} className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                  {problem?.id === l.id && <RowProblem colSpan={6} message={problem.message} />}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
