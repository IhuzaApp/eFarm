"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Ban, Check, RotateCcw, X } from "lucide-react";
import { setUserStatusAction } from "@/app/actions/adminData";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { RowProblem, useAdminAction } from "@/components/admin/useAdminAction";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { AdminUserRow, UserRoleName, UserState } from "@/types/adminData";

type Filter = "All" | "pending" | UserRoleName;

const statusTone: Record<UserState, Tone> = { active: "success", pending: "warning", suspended: "danger", rejected: "neutral" };
const statusLabel: Record<UserState, string> = { active: "Active", pending: "Pending", suspended: "Suspended", rejected: "Rejected" };
const roleLabel: Record<UserRoleName, string> = { buyer: "Buyer", seller: "Seller", veterinarian: "Veterinarian", admin: "Admin" };
const filterLabel: Record<Filter, string> = { All: "All", pending: "Pending approval", buyer: "Buyers", seller: "Sellers", veterinarian: "Vets", admin: "Admins" };

/** Vets and sellers have their own pages. Everyone else opens a general account page. */
const detailHref = (u: AdminUserRow): string => (u.role === "veterinarian" ? `/admin/veterinarians/${u.id}` : u.role === "seller" && u.sellerId ? `/admin/sellers/${u.sellerId}` : `/admin/users/${u.id}`);

export default function UsersView({ users, selfId }: { users: AdminUserRow[]; selfId: string }) {
  const { run, pending, problem } = useAdminAction();
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const matchesFilter = (u: AdminUserRow, f: Filter) => f === "All" || (f === "pending" ? u.status === "pending" : u.role === f);
  const q = search.trim().toLowerCase();
  const rows = users.filter((u) => matchesFilter(u, filter) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)));
  const setStatus = (u: AdminUserRow, status: UserState) => run(u.id, () => setUserStatusAction(u.id, status));

  return (
    <>
      <AdminPageHeader title="Users" description="Manage accounts. Suspended users cannot sign in, order or publish listings. Veterinarians and sellers are approved on their own pages." />

      <Panel
        flush
        title="All users"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Role" value={filter} onChange={setFilter} options={(["All", "pending", "buyer", "seller", "veterinarian", "admin"] as Filter[]).map((id) => ({ id, label: filterLabel[id], count: users.filter((u) => matchesFilter(u, id)).length }))} />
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
                const self = u.id === selfId;
                const locked = self || u.role === "admin";
                return (
                  <Fragment key={u.id}>
                    <tr className={tableClass.row}>
                      <td className={tableClass.td}>
                        <div className="flex items-center gap-3">
                          <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{u.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span>
                          <span><Link href={detailHref(u)} className="block font-semibold text-slate-900 underline-offset-2 hover:underline">{u.name}{self && <span className="ml-2 text-xs font-medium text-slate-400">(you)</span>}</Link><span className="block text-xs text-slate-500">{u.email}</span></span>
                        </div>
                      </td>
                      <td className={tableClass.td}>{roleLabel[u.role]}</td>
                      <td className={tableClass.td}><Badge tone={statusTone[u.status]}>{statusLabel[u.status]}</Badge></td>
                      <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(u.joined.slice(0, 10))}</td>
                      <td className={`${tableClass.td} whitespace-nowrap`}>{u.lastActive ? formatDate(u.lastActive.slice(0, 10)) : "Never"}</td>
                      <td className={`${tableClass.td} text-right`}>{u.orders}</td>
                      <td className={tableClass.td}>
                        <div className={cn("flex justify-end gap-2", pending && "pointer-events-none opacity-60")}>
                          {locked ? null : u.status === "pending" ? (<>
                            <RowAction tone="approve" icon={Check} label="Approve" onClick={() => setStatus(u, "active")} />
                            <RowAction tone="danger" icon={X} label="Reject" onClick={() => setStatus(u, "rejected")} />
                          </>) : u.status === "rejected" ? (
                            <RowAction icon={RotateCcw} label="Reopen" onClick={() => setStatus(u, "pending")} />
                          ) : u.status === "active" ? (
                            <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => setStatus(u, "suspended")} />
                          ) : (
                            <RowAction tone="approve" icon={RotateCcw} label="Reactivate" onClick={() => setStatus(u, "active")} />
                          )}
                        </div>
                      </td>
                    </tr>
                    {problem?.id === u.id && <RowProblem colSpan={7} message={problem.message} />}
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
