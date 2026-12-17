"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Check, FileText, RotateCcw, Syringe, X } from "lucide-react";
import { setRecordVerificationAction } from "@/app/actions/adminData";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { RowProblem, useAdminAction } from "@/components/admin/useAdminAction";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { AdminRecordRow, RecordState } from "@/types/adminData";

type Filter = "All" | RecordState;

const statusTone: Record<RecordState, Tone> = { Pending: "warning", Verified: "success", Rejected: "danger" };

export default function HealthRecordsView({ records }: { records: AdminRecordRow[] }) {
  const { run, pending, problem } = useAdminAction();
  const [filter, setFilter] = useState<Filter>("Pending");
  const [search, setSearch] = useState("");

  const count = (f: Filter) => records.filter((r) => f === "All" || r.status === f).length;
  const q = search.trim().toLowerCase();
  const rows = records.filter((r) => (filter === "All" || r.status === filter) && (!q || `${r.title} ${r.animalName} ${r.animalId} ${r.owner} ${r.issuer}`.toLowerCase().includes(q)));
  const act = (r: AdminRecordRow, status: "pending" | "verified" | "rejected") => run(`${r.source}:${r.id}`, () => setRecordVerificationAction(r.source, r.id, status));

  return (
    <>
      <AdminPageHeader title="Health records" description="Vaccinations, treatments and health certificates added by owners and sellers. A record shows as verified only after you or a licensed vet confirm it." />

      <p className="mb-6 flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
        <Syringe className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>Verify a record only after checking the document and the issuing veterinarian. Owners and sellers can never mark their own records as verified.</span>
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
                <th className={tableClass.th}>Animal</th>
                <th className={tableClass.th}>Entered by</th>
                <th className={tableClass.th}>Date</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={6}>No records match this view.</EmptyRow>}
              {rows.map((r) => {
                const key = `${r.source}:${r.id}`;
                return (
                  <Fragment key={key}>
                    <tr className={tableClass.row}>
                      <td className={tableClass.td}>
                        <p className="flex items-center gap-2 font-semibold text-slate-900">{r.source === "certificate" ? <FileText className="h-4 w-4 text-slate-400" aria-hidden /> : <Syringe className="h-4 w-4 text-slate-400" aria-hidden />}{r.title}</p>
                        <p className="text-xs text-slate-500">{r.kindLabel}</p>
                      </td>
                      <td className={tableClass.td}>
                        <Link href={`/admin/animals/${r.animalId}`} className="font-medium text-slate-900 underline-offset-2 hover:underline">{r.animalName}</Link>
                        <p className="text-xs text-slate-500">{r.animalId} · {r.owner}</p>
                      </td>
                      <td className={tableClass.td}>{r.issuer}</td>
                      <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(r.submitted.slice(0, 10))}</td>
                      <td className={tableClass.td}><Badge tone={statusTone[r.status]}>{r.status}</Badge></td>
                      <td className={tableClass.td}>
                        <div className={cn("flex justify-end gap-2", pending && "pointer-events-none opacity-60")}>
                          {r.status === "Pending" && (<>
                            <RowAction tone="approve" icon={Check} label="Verify" onClick={() => act(r, "verified")} />
                            <RowAction tone="danger" icon={X} label="Reject" onClick={() => act(r, "rejected")} />
                          </>)}
                          {r.status === "Verified" && <RowAction tone="danger" icon={X} label="Revoke" onClick={() => act(r, "rejected")} />}
                          {r.status === "Rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => act(r, "pending")} />}
                        </div>
                      </td>
                    </tr>
                    {problem?.id === key && <RowProblem colSpan={6} message={problem.message} />}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
