"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, Flag, RotateCcw, Trash2 } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { adminListings, type AdminListing, type ListingModerationStatus } from "@/data/admin";
import { formatDate } from "@/lib/farm";
import { useAdminStore } from "@/store/admin";

type Filter = "Needs review" | "Active" | "Removed" | "All";

const statusTone: Record<ListingModerationStatus, Tone> = { Active: "success", "Pending review": "warning", Flagged: "danger", Removed: "neutral" };

const typeOptions = ["All types", "For sale", "Adoption", "Batch", "Upcoming"] as const;

export default function AdminListingsPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);

  const [filter, setFilter] = useState<Filter>("Needs review");
  const [type, setType] = useState<(typeof typeOptions)[number]>("All types");
  const [search, setSearch] = useState("");

  const statusOf = (l: AdminListing): ListingModerationStatus => (decisions[`listing:${l.id}`] as ListingModerationStatus | undefined) ?? l.status;
  const matches = (l: AdminListing, f: Filter): boolean => {
    const s = statusOf(l);
    return f === "All" || (f === "Needs review" ? s === "Pending review" || s === "Flagged" : s === f);
  };

  const rows = adminListings.filter((l) => {
    if (!matches(l, filter)) return false;
    if (type !== "All types" && l.typeLabel !== type) return false;
    const q = search.trim().toLowerCase();
    return !q || `${l.title} ${l.seller}`.toLowerCase().includes(q);
  });

  const act = (l: AdminListing, status: ListingModerationStatus, action: string) => decide(`listing:${l.id}`, status, { action, target: l.title, area: "Listings" });

  return (
    <>
      <AdminPageHeader title="Listings" description="Approve new listings, handle flagged ones and remove anything that breaks the rules. Pets and farm animals are reviewed together." />
      <DemoNotice />

      <Panel
        flush
        title="Listing moderation"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter>
              label="Listing status"
              value={filter}
              onChange={setFilter}
              options={(["Needs review", "Active", "Removed", "All"] as Filter[]).map((id) => ({ id, label: id, count: adminListings.filter((l) => matches(l, id)).length }))}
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
                <th className={tableClass.th}>Submitted</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={6}>No listings match this view.</EmptyRow>}
              {rows.map((l) => {
                const status = statusOf(l);
                return (
                  <tr key={l.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900">{l.title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><Badge tone="indigo">{l.typeLabel}</Badge> {l.kind === "Pet" ? "Pet" : "Farm animal"}</p>
                    </td>
                    <td className={tableClass.td}>{l.seller}</td>
                    <td className={tableClass.td}>{l.price}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(l.submitted)}</td>
                    <td className={tableClass.td}>
                      <Badge tone={statusTone[status]}>{status}</Badge>
                      {l.flag && status !== "Active" && status !== "Removed" && <p className="mt-1 max-w-56 text-xs text-rose-600">{l.flag}</p>}
                    </td>
                    <td className={tableClass.td}>
                      <div className="flex flex-wrap justify-end gap-2">
                        {(status === "Pending review" || status === "Flagged") && <RowAction tone="approve" icon={Check} label="Approve" onClick={() => act(l, "Active", "Approved listing")} />}
                        {status === "Active" && <RowAction tone="warn" icon={Flag} label="Flag" onClick={() => act(l, "Flagged", "Flagged listing")} />}
                        {status !== "Removed" && <RowAction tone="danger" icon={Trash2} label="Remove" onClick={() => act(l, "Removed", "Removed listing")} />}
                        {status === "Removed" && <RowAction icon={RotateCcw} label="Restore" onClick={() => act(l, "Active", "Restored listing")} />}
                        {l.href && (
                          <Link href={l.href} aria-label={`View ${l.title} on the public site`} className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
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
