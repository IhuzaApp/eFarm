"use client";

import { useState } from "react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, Panel, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin";
import { useAdminStore, type AuditEntry } from "@/store/admin";

const areaTone: Record<string, Tone> = {
  Sellers: "indigo",
  Listings: "info",
  "Health records": "success",
  Users: "warning",
  Orders: "danger",
  Animals: "success",
  Veterinarians: "success",
  Finance: "neutral",
  Categories: "indigo",
  Settings: "neutral",
};

/** Entries from the database, plus this session's decisions on the sample-data areas at the top. */
export default function AuditLogView({ serverEntries }: { serverEntries: AuditEntry[] }) {
  const log = useAdminStore((s) => s.log);
  const [area, setArea] = useState("All areas");
  const [search, setSearch] = useState("");

  const entries = [...log, ...serverEntries];
  const areas = ["All areas", ...new Set(entries.map((e) => e.area))];

  const rows = entries.filter((e) => {
    if (area !== "All areas" && e.area !== area) return false;
    const q = search.trim().toLowerCase();
    return !q || `${e.action} ${e.target} ${e.actor}`.toLowerCase().includes(q);
  });

  return (
    <>
      <AdminPageHeader title="Audit log" description="A record of every moderation and configuration action. In production this log is written by the backend and cannot be edited." />
      <DemoNotice>{log.length > 0 ? `${log.length} action${log.length === 1 ? "" : "s"} recorded in this session appear at the top.` : "Actions you take in this session will appear at the top of this log."}</DemoNotice>

      <Panel
        flush
        title="Activity"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Filter by area" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {areas.map((a) => <option key={a}>{a}</option>)}
            </select>
            <SearchBox value={search} onChange={setSearch} placeholder="Search activity…" label="Search activity" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>When</th>
                <th className={tableClass.th}>Actor</th>
                <th className={tableClass.th}>Action</th>
                <th className={tableClass.th}>Target</th>
                <th className={tableClass.th}>Area</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={5}>No activity matches this view.</EmptyRow>}
              {rows.map((e) => (
                <tr key={e.id} className={tableClass.row}>
                  <td className={`${tableClass.td} whitespace-nowrap text-slate-500`}>{formatDateTime(e.at)}</td>
                  <td className={tableClass.td}>{e.actor}</td>
                  <td className={`${tableClass.td} font-semibold text-slate-900`}>{e.action}</td>
                  <td className={tableClass.td}>{e.target}</td>
                  <td className={tableClass.td}><Badge tone={areaTone[e.area] ?? "neutral"}>{e.area}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
