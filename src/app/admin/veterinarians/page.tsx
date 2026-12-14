"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, Check, RotateCcw, X } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { adminUsers, vetProfiles, type AdminUser, type UserStatus } from "@/data/admin";
import { registryAnimals } from "@/data/registry";
import { formatDate } from "@/lib/farm";
import { useAdminStore } from "@/store/admin";
import { useRegistryStore } from "@/store/registry";

type Filter = "All" | UserStatus;

const statusTone: Record<UserStatus, Tone> = { Active: "success", Pending: "warning", Suspended: "danger", Rejected: "neutral" };
const vets = adminUsers.filter((u) => u.role === "Veterinarian");

export default function AdminVeterinariansPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);
  const access = useRegistryStore((s) => s.access);

  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const statusOf = (u: AdminUser): UserStatus => (decisions[`user:${u.id}`] as UserStatus | undefined) ?? u.status;
  const patientsOf = (u: AdminUser) => registryAnimals.filter((a) => a.events.some((e) => e.source === "vet" && e.by === u.name));
  const lookupsOf = (u: AdminUser) => access.filter((a) => a.by === u.name).length;

  const rows = vets.filter((u) => {
    if (filter !== "All" && statusOf(u) !== filter) return false;
    const q = search.trim().toLowerCase();
    const p = vetProfiles[u.id];
    return !q || `${u.name} ${u.email} ${p?.clinic ?? ""} ${p?.licence ?? ""}`.toLowerCase().includes(q);
  });

  const setStatus = (u: AdminUser, status: UserStatus, action: string) => decide(`user:${u.id}`, status, { action, target: u.name, area: "Veterinarians" });

  return (
    <>
      <AdminPageHeader title="Veterinarians" description="Licensed vets who can look up an animal by its ID and add treatment and vaccination records. Check the licence before approving an account." />
      <DemoNotice>Sample vets with example email addresses and licence numbers.</DemoNotice>

      <Panel
        flush
        title="Veterinarians"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Vet status" value={filter} onChange={setFilter} options={(["All", "Pending", "Active", "Suspended", "Rejected"] as Filter[]).map((id) => ({ id, label: id === "Pending" ? "Pending approval" : id, count: vets.filter((u) => id === "All" || statusOf(u) === id).length }))} />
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
              {rows.map((u) => {
                const status = statusOf(u);
                const profile = vetProfiles[u.id];
                const patients = patientsOf(u);
                return (
                  <tr key={u.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                      <p className="text-xs text-slate-400">Joined {formatDate(u.joined)}</p>
                    </td>
                    <td className={tableClass.td}>{profile ? <><p>{profile.clinic}</p><p className="text-xs text-slate-500">{profile.district}</p></> : <span className="text-xs text-slate-400">Not provided</span>}</td>
                    <td className={`${tableClass.td} font-mono text-xs`}>{profile?.licence ?? "Not provided"}</td>
                    <td className={tableClass.td}>
                      {patients.length === 0 ? <span className="text-xs text-slate-400">None yet</span> : (
                        <ul className="flex max-w-60 flex-wrap gap-1">
                          {patients.map((a) => <li key={a.id}><Link href={`/admin/animals/${a.id}`} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200">{a.id}</Link></li>)}
                        </ul>
                      )}
                    </td>
                    <td className={`${tableClass.td} text-right`}>{lookupsOf(u)}</td>
                    <td className={tableClass.td}><Badge tone={statusTone[status]}>{status}</Badge></td>
                    <td className={tableClass.td}>
                      <div className="flex justify-end gap-2">
                        {status === "Pending" && (<>
                          <RowAction tone="approve" icon={Check} label="Approve" onClick={() => setStatus(u, "Active", "Approved veterinarian")} />
                          <RowAction tone="danger" icon={X} label="Reject" onClick={() => setStatus(u, "Rejected", "Rejected veterinarian")} />
                        </>)}
                        {status === "Active" && <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => setStatus(u, "Suspended", "Suspended veterinarian")} />}
                        {status === "Suspended" && <RowAction tone="approve" icon={RotateCcw} label="Reinstate" onClick={() => setStatus(u, "Active", "Reinstated veterinarian")} />}
                        {status === "Rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => setStatus(u, "Pending", "Reopened veterinarian application")} />}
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
