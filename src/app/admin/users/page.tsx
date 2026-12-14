"use client";

import { useState } from "react";
import { Ban, Check, RotateCcw, X } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { accountChecks, adminUsers, currentAdmin, type AdminUser, type UserRole, type UserStatus } from "@/data/admin";
import { formatDate } from "@/lib/farm";
import { useAdminStore } from "@/store/admin";

type Filter = "All" | "Pending" | UserRole;

const roles: UserRole[] = ["Buyer", "Seller", "Veterinarian", "Admin"];

const statusTone: Record<UserStatus, Tone> = { Active: "success", Pending: "warning", Suspended: "danger", Rejected: "neutral" };

export default function AdminUsersPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);

  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const roleOf = (u: AdminUser): UserRole => (decisions[`role:${u.id}`] as UserRole | undefined) ?? u.role;
  const statusOf = (u: AdminUser): UserStatus => (decisions[`user:${u.id}`] as UserStatus | undefined) ?? u.status;
  const isSelf = (u: AdminUser) => u.email === currentAdmin.email;
  const matchesFilter = (u: AdminUser, f: Filter) => f === "All" || (f === "Pending" ? statusOf(u) === "Pending" : roleOf(u) === f);

  const rows = adminUsers.filter((u) => {
    if (!matchesFilter(u, filter)) return false;
    const q = search.trim().toLowerCase();
    return !q || `${u.name} ${u.email}`.toLowerCase().includes(q);
  });

  const setStatus = (u: AdminUser, status: UserStatus, action: string) => decide(`user:${u.id}`, status, { action, target: u.name, area: "Users" });

  const setRole = (u: AdminUser, role: UserRole) => decide(`role:${u.id}`, role, { action: `Changed role to ${role}`, target: u.name, area: "Users" });

  return (
    <>
      <AdminPageHeader title="Users" description="Manage accounts and roles. Suspended users cannot sign in, order or publish listings." />
      <DemoNotice>Demo console with sample accounts and example email addresses. Role and status changes apply to this session only.</DemoNotice>

      <Panel
        flush
        title="All users"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Role" value={filter} onChange={setFilter} options={(["All", "Pending", ...roles] as Filter[]).map((id) => ({ id, label: id === "Veterinarian" ? "Vets" : id === "Pending" ? "Pending approval" : id, count: adminUsers.filter((u) => matchesFilter(u, id)).length }))} />
            <SearchBox value={search} onChange={setSearch} placeholder="Search name or email…" label="Search users" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>User</th>
                <th className={tableClass.th}>Role</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}>Joined</th>
                <th className={tableClass.th}>Last active</th>
                <th className={`${tableClass.th} text-right`}>Orders</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={7}>No users match this view.</EmptyRow>}
              {rows.map((u) => {
                const status = statusOf(u);
                return (
                  <tr key={u.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">{u.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span>
                        <span><span className="block font-semibold text-slate-900">{u.name}{isSelf(u) && <span className="ml-2 text-xs font-medium text-slate-400">(you)</span>}</span><span className="block text-xs text-slate-500">{u.email}</span></span>
                      </div>
                    </td>
                    <td className={tableClass.td}>
                      <select
                        value={roleOf(u)}
                        onChange={(e) => setRole(u, e.target.value as UserRole)}
                        disabled={isSelf(u)}
                        aria-label={`Role for ${u.name}`}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-400"
                      >
                        {roles.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className={tableClass.td}>
                      <Badge tone={statusTone[status]}>{status}</Badge>
                      {status === "Pending" && <p className="mt-1 text-xs text-slate-500">{accountChecks[roleOf(u)]}</p>}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(u.joined)}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(u.lastActive)}</td>
                    <td className={`${tableClass.td} text-right`}>{u.orders}</td>
                    <td className={tableClass.td}>
                      <div className="flex justify-end gap-2">
                        {isSelf(u) ? null : status === "Pending" ? (<>
                          <RowAction tone="approve" icon={Check} label="Approve" onClick={() => setStatus(u, "Active", "Approved account")} />
                          <RowAction tone="danger" icon={X} label="Reject" onClick={() => setStatus(u, "Rejected", "Rejected account")} />
                        </>) : status === "Rejected" ? (
                          <RowAction icon={RotateCcw} label="Reopen" onClick={() => setStatus(u, "Pending", "Reopened account application")} />
                        ) : status === "Active" ? (
                          <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => setStatus(u, "Suspended", "Suspended user")} />
                        ) : (
                          <RowAction tone="approve" icon={RotateCcw} label="Reactivate" onClick={() => setStatus(u, "Active", "Reactivated user")} />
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
