"use client";

import { useState } from "react";
import { Check, FileText, RotateCcw, Syringe, X } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { adminHealthRecords, type AdminHealthRecord, type HealthRecordStatus } from "@/data/admin";
import { formatDate } from "@/lib/farm";
import { useAdminStore } from "@/store/admin";

type Filter = "All" | HealthRecordStatus;

const statusTone: Record<HealthRecordStatus, Tone> = { Pending: "warning", Verified: "success", Rejected: "danger" };

export default function AdminHealthRecordsPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);

  const [filter, setFilter] = useState<Filter>("Pending");
  const [search, setSearch] = useState("");

  const statusOf = (r: AdminHealthRecord): HealthRecordStatus => (decisions[`record:${r.id}`] as HealthRecordStatus | undefined) ?? r.status;
  const count = (f: Filter) => adminHealthRecords.filter((r) => f === "All" || statusOf(r) === f).length;

  const rows = adminHealthRecords.filter((r) => {
    if (filter !== "All" && statusOf(r) !== filter) return false;
    const q = search.trim().toLowerCase();
    return !q || `${r.title} ${r.listingTitle} ${r.farmName} ${r.issuer}`.toLowerCase().includes(q);
  });

  const act = (r: AdminHealthRecord, status: HealthRecordStatus, action: string) => decide(`record:${r.id}`, status, { action, target: `${r.title}, ${r.listingTitle}`, area: "Health records" });

  return (
    <>
      <AdminPageHeader title="Health records" description="Vaccination records and health certificates submitted by sellers. Buyers see a record as verified only after you confirm it." />
      <DemoNotice />

      <p className="mb-6 flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
        <Syringe className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
        <span>Verify a record only after checking the document and the issuing veterinarian. Sellers can never mark their own records as verified.</span>
      </p>

      <Panel
        flush
        title="Verification queue"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Record status" value={filter} onChange={setFilter} options={(["Pending", "Verified", "Rejected", "All"] as Filter[]).map((id) => ({ id, label: id, count: count(id) }))} />
            <SearchBox value={search} onChange={setSearch} placeholder="Search records…" label="Search records" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Record</th>
                <th className={tableClass.th}>Listing</th>
                <th className={tableClass.th}>Issued by</th>
                <th className={tableClass.th}>Submitted</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={6}>No records match this view.</EmptyRow>}
              {rows.map((r) => {
                const status = statusOf(r);
                return (
                  <tr key={r.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <p className="flex items-center gap-2 font-semibold text-slate-900">{r.kind === "Certificate" ? <FileText className="w-4 h-4 text-slate-400" aria-hidden /> : <Syringe className="w-4 h-4 text-slate-400" aria-hidden />}{r.title}</p>
                      <p className="text-xs text-slate-500">{r.kind}</p>
                    </td>
                    <td className={tableClass.td}><p>{r.listingTitle}</p><p className="text-xs text-slate-500">{r.farmName}</p></td>
                    <td className={tableClass.td}>{r.issuer}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(r.submitted)}</td>
                    <td className={tableClass.td}><Badge tone={statusTone[status]}>{status}</Badge></td>
                    <td className={tableClass.td}>
                      <div className="flex justify-end gap-2">
                        {status === "Pending" && (<>
                          <RowAction tone="approve" icon={Check} label="Verify" onClick={() => act(r, "Verified", "Verified health record")} />
                          <RowAction tone="danger" icon={X} label="Reject" onClick={() => act(r, "Rejected", "Rejected health record")} />
                        </>)}
                        {status === "Verified" && <RowAction tone="danger" icon={X} label="Revoke" onClick={() => act(r, "Rejected", "Revoked health record verification")} />}
                        {status === "Rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => act(r, "Pending", "Reopened health record")} />}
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
