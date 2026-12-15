"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, RotateCcw, X } from "lucide-react";
import { setVetStatusAction } from "@/app/actions/registry";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { formatDate } from "@/lib/farm";
import type { VetSummary } from "@/types/registry";

type Status = VetSummary["status"];
type Filter = "All" | Status;

const filters: Filter[] = ["All", "pending", "active", "suspended", "rejected"];
const filterLabel: Record<Filter, string> = { All: "All", pending: "Pending approval", active: "Active", suspended: "Suspended", rejected: "Rejected" };
const statusTone: Record<Status, Tone> = { active: "success", pending: "warning", suspended: "danger", rejected: "neutral" };

export default function VeterinariansView({ vets }: { vets: VetSummary[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | undefined>();

  const rows = vets.filter((u) => {
    if (filter !== "All" && u.status !== filter) return false;
    const q = search.trim().toLowerCase();
    return !q || `${u.name} ${u.email} ${u.clinic ?? ""} ${u.licence ?? ""}`.toLowerCase().includes(q);
  });

  const setStatus = (u: VetSummary, status: Status) => {
    setError(undefined);
    startTransition(async () => {
      const done = await setVetStatusAction(u.id, status);
      if (!done) setError(`${u.name} could not be updated.`);
      router.refresh();
    });
  };

  return (
    <>
      <AdminPageHeader title="Veterinarians" description="Licensed vets who can look up an animal by its ID and add treatment and vaccination records. Check the licence before approving an account." />
      <DemoNotice>Sample vets with example email addresses and licence numbers.</DemoNotice>
      {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}

      <Panel
        flush
        title="Veterinarians"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Vet status" value={filter} onChange={setFilter} options={filters.map((id) => ({ id, label: filterLabel[id], count: vets.filter((u) => id === "All" || u.status === id).length }))} />
            <SearchBox value={search} onChange={setSearch} placeholder="Search name, clinic or licence…" label="Search veterinarians" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Veterinarian</th>
                <th className={tableClass.th}>Clinic</th>
                <th className={tableClass.th}>Licence</th>
                <th className={tableClass.th}>Animals treated</th>
                <th className={`${tableClass.th} text-right`}>ID lookups</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={7}>No veterinarians match this view.</EmptyRow>}
              {rows.map((u) => (
                <tr key={u.id} className={tableClass.row}>
                  <td className={tableClass.td}>
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                    <p className="text-xs text-slate-400">Joined {formatDate(u.joined)}</p>
                  </td>
                  <td className={tableClass.td}>{u.clinic ? <><p>{u.clinic}</p><p className="text-xs text-slate-500">{u.district}</p></> : <span className="text-xs text-slate-400">Not provided</span>}</td>
                  <td className={`${tableClass.td} font-mono text-xs`}>{u.licence ?? "Not provided"}</td>
                  <td className={tableClass.td}>
                    {u.patients.length === 0 ? <span className="text-xs text-slate-400">None yet</span> : (
                      <ul className="flex max-w-60 flex-wrap gap-1">
                        {u.patients.map((id) => <li key={id}><Link href={`/admin/animals/${id}`} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200">{id}</Link></li>)}
                      </ul>
                    )}
                  </td>
                  <td className={`${tableClass.td} text-right`}>{u.lookups}</td>
                  <td className={tableClass.td}><Badge tone={statusTone[u.status]}>{filterLabel[u.status]}</Badge></td>
                  <td className={tableClass.td}>
                    <div className={`flex justify-end gap-2 ${pending ? "pointer-events-none opacity-60" : ""}`}>
                      {u.status === "pending" && (<>
                        <RowAction tone="approve" icon={Check} label="Approve" onClick={() => setStatus(u, "active")} />
                        <RowAction tone="danger" icon={X} label="Reject" onClick={() => setStatus(u, "rejected")} />
                      </>)}
                      {u.status === "active" && <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => setStatus(u, "suspended")} />}
                      {u.status === "suspended" && <RowAction tone="approve" icon={RotateCcw} label="Reinstate" onClick={() => setStatus(u, "active")} />}
                      {u.status === "rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => setStatus(u, "pending")} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
