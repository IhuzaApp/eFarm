"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, RotateCcw, TriangleAlert, X } from "lucide-react";
import { AdminPageHeader, Badge, DemoNotice, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { adminAnimalRegistrations, type RegistrationStatus } from "@/data/admin";
import { animalCategoryEmoji, getAnimalCategory } from "@/data/categories";
import { registryAnimals, type RegistryAnimal, type RegistryStatus } from "@/data/registry";
import { effectiveAnimal, type ReleaseMap } from "@/lib/registry";
import { useAdminStore } from "@/store/admin";

type Filter = "All" | "Needs verifying" | "For sale" | "Not for sale" | "Groups";

const verificationTone: Record<RegistrationStatus, Tone> = { Pending: "warning", Verified: "success", Rejected: "danger" };
const statusTone: Record<RegistryStatus, Tone> = { "Not for sale": "neutral", "For sale": "success", Adoption: "info", Upcoming: "indigo", Reserved: "warning", Sold: "neutral" };

export default function AdminAnimalsPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const escrow = useAdminStore((s) => s.escrow);
  const decide = useAdminStore((s) => s.decide);

  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const releases: ReleaseMap = Object.fromEntries(Object.entries(escrow).map(([id, o]) => [id, o ? { at: o.at, by: o.by } : undefined]));
  const animals = registryAnimals.map((a) => effectiveAnimal(a, releases));

  const verificationOf = (a: RegistryAnimal): RegistrationStatus =>
    a.source.type === "registration" ? ((decisions[`animal:${a.source.ref}`] as RegistrationStatus | undefined) ?? a.verification) : a.verification;

  const matches = (a: RegistryAnimal, f: Filter): boolean => {
    switch (f) {
      case "Needs verifying": return verificationOf(a) === "Pending";
      case "For sale": return a.status === "For sale" || a.status === "Adoption" || a.status === "Upcoming";
      case "Not for sale": return a.status === "Not for sale";
      case "Groups": return a.kind === "group";
      default: return true;
    }
  };

  const q = search.trim().toLowerCase();
  const rows = animals.filter((a) => matches(a, filter) && (!q || `${a.id} ${a.name} ${a.breed} ${a.owner} ${a.identifier?.value ?? ""}`.toLowerCase().includes(q)));

  const registrationFor = (a: RegistryAnimal) => (a.source.type === "registration" ? adminAnimalRegistrations.find((r) => r.id === a.source.ref) : undefined);
  const act = (a: RegistryAnimal, status: RegistrationStatus, action: string) =>
    decide(`animal:${a.source.ref}`, status, { action, target: `${a.id}, ${a.name}`, area: "Animals" });

  return (
    <>
      <AdminPageHeader title="Animals" description="Every pet, animal and group on the platform has a permanent ID, whether it is for sale, owned or only registered. Search by ID to trace one." />
      <DemoNotice />

      <Panel
        flush
        title="Animal registry"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Registry view" value={filter} onChange={setFilter} options={(["All", "Needs verifying", "For sale", "Not for sale", "Groups"] as Filter[]).map((id) => ({ id, label: id, count: animals.filter((a) => matches(a, id)).length }))} />
            <SearchBox value={search} onChange={setSearch} placeholder="Search by ID, name or owner…" label="Search the registry" />
          </div>
        }
      >
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>ID</th>
                <th className={tableClass.th}>Animal</th>
                <th className={tableClass.th}>Owner</th>
                <th className={`${tableClass.th} text-right`}>Qty</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}>Verification</th>
                <th className={tableClass.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <EmptyRow colSpan={7}>No animals match this view.</EmptyRow>}
              {rows.map((a) => {
                const verification = verificationOf(a);
                const reg = registrationFor(a);
                return (
                  <tr key={a.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <Link href={`/admin/animals/${a.id}`} className="font-mono text-xs font-semibold text-slate-900 underline-offset-2 hover:underline">{a.id}</Link>
                    </td>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900"><span aria-hidden className="mr-2">{animalCategoryEmoji(a.categoryId)}</span>{a.name}</p>
                      <p className="text-xs text-slate-500">{getAnimalCategory(a.categoryId)?.name}, {a.breed}</p>
                      {reg?.note && verification === "Pending" && <p className="mt-1 flex max-w-56 items-start gap-1 text-xs text-amber-700"><TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{reg.note}</p>}
                    </td>
                    <td className={tableClass.td}>{a.owner}</td>
                    <td className={`${tableClass.td} text-right`}>{a.quantity.toLocaleString("en-US")}</td>
                    <td className={tableClass.td}><Badge tone={statusTone[a.status]}>{a.status}</Badge></td>
                    <td className={tableClass.td}><Badge tone={verificationTone[verification]}>{verification}</Badge></td>
                    <td className={tableClass.td}>
                      <div className="flex justify-end gap-2">
                        {reg && verification === "Pending" && (<>
                          <RowAction tone="approve" icon={Check} label="Verify" onClick={() => act(a, "Verified", "Verified animal registration")} />
                          <RowAction tone="danger" icon={X} label="Reject" onClick={() => act(a, "Rejected", "Rejected animal registration")} />
                        </>)}
                        {reg && verification === "Verified" && <RowAction tone="danger" icon={X} label="Revoke" onClick={() => act(a, "Rejected", "Revoked animal verification")} />}
                        {reg && verification === "Rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => act(a, "Pending", "Reopened animal registration")} />}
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
