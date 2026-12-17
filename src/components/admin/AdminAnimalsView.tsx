"use client";

import { Fragment, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, RotateCcw, TriangleAlert, X } from "lucide-react";
import { setAnimalVerificationAction } from "@/app/actions/registry";
import { AdminPageHeader, Badge, EmptyRow, FilterTabs, Panel, RowAction, SearchBox, tableClass, type Tone } from "@/components/admin/ui";
import { animalCategoryEmoji, getAnimalCategory } from "@/data/categories";
import AnimalAvatar from "@/components/media/AnimalAvatar";
import type { AnimalStatus, AnimalSummary, AnimalVerification } from "@/types/registry";

type Filter = "All" | "Needs verifying" | "For sale" | "Not for sale" | "Groups";
const filters: Filter[] = ["All", "Needs verifying", "For sale", "Not for sale", "Groups"];

const verificationTone: Record<AnimalVerification, Tone> = { "Not required": "neutral", Pending: "warning", Verified: "success", Rejected: "danger" };
const statusTone: Record<AnimalStatus, Tone> = { "Not for sale": "neutral", "For sale": "success", Adoption: "info", Upcoming: "indigo", Reserved: "warning", Sold: "neutral" };

const matches = (a: AnimalSummary, f: Filter): boolean => {
  switch (f) {
    case "Needs verifying": return a.verification === "Pending";
    case "For sale": return a.status === "For sale" || a.status === "Adoption" || a.status === "Upcoming";
    case "Not for sale": return a.status === "Not for sale";
    case "Groups": return a.kind === "group";
    default: return true;
  }
};

export default function AdminAnimalsView({ animals }: { animals: AnimalSummary[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [problem, setProblem] = useState<{ id: string; message: string } | undefined>();

  const q = search.trim().toLowerCase();
  const rows = animals.filter((a) => matches(a, filter) && (!q || `${a.id} ${a.name} ${a.breed} ${a.owner} ${a.identifierValue ?? ""}`.toLowerCase().includes(q)));

  const act = (a: AnimalSummary, status: "pending" | "verified" | "rejected") => {
    setProblem(undefined);
    startTransition(async () => {
      const done = await setAnimalVerificationAction(a.id, status);
      if (!done.ok) setProblem({ id: a.id, message: done.message });
      router.refresh();
    });
  };

  return (
    <>
      <AdminPageHeader title="Animals" description="Every pet, animal and group on the platform has a permanent ID, whether it is for sale, owned or only registered. Search by ID to trace one." />

      <Panel
        flush
        title="Animal registry"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <FilterTabs<Filter> label="Registry view" value={filter} onChange={setFilter} options={filters.map((id) => ({ id, label: id, count: animals.filter((a) => matches(a, id)).length }))} />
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
                // Only animals offered for sale are checked. Verifying a seller's animal puts it in the marketplace.
                const reviewable = a.status !== "Not for sale";
                return (
                  <Fragment key={a.id}>
                  <tr className={tableClass.row}>
                    <td className={tableClass.td}>
                      <Link href={`/admin/animals/${a.id}`} className="font-mono text-xs font-semibold text-slate-900 underline-offset-2 hover:underline">{a.id}</Link>
                    </td>
                    <td className={tableClass.td}>
                      <p className="flex items-center font-semibold text-slate-900"><AnimalAvatar photo={a.photo} emoji={animalCategoryEmoji(a.categoryId)} name={a.name} className="mr-2 h-8 w-8 shrink-0 rounded-lg bg-slate-100 text-lg" />{a.name}</p>
                      <p className="text-xs text-slate-500">{getAnimalCategory(a.categoryId)?.name}, {a.breed}</p>
                      {a.note && a.verification === "Pending" && <p className="mt-1 flex max-w-56 items-start gap-1 text-xs text-amber-700"><TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{a.note}</p>}
                    </td>
                    <td className={tableClass.td}>{a.owner}</td>
                    <td className={`${tableClass.td} text-right`}>{a.quantity.toLocaleString("en-US")}</td>
                    <td className={tableClass.td}><Badge tone={statusTone[a.status]}>{a.status}</Badge></td>
                    <td className={tableClass.td}><Badge tone={verificationTone[a.verification]}>{a.verification}</Badge></td>
                    <td className={tableClass.td}>
                      <div className={`flex justify-end gap-2 ${pending ? "pointer-events-none opacity-60" : ""}`}>
                        {reviewable && a.verification === "Pending" && (<>
                          <RowAction tone="approve" icon={Check} label="Verify" onClick={() => act(a, "verified")} />
                          <RowAction tone="danger" icon={X} label="Reject" onClick={() => act(a, "rejected")} />
                        </>)}
                        {reviewable && a.verification === "Verified" && <RowAction tone="danger" icon={X} label="Revoke" onClick={() => act(a, "rejected")} />}
                        {reviewable && a.verification === "Rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => act(a, "pending")} />}
                      </div>
                    </td>
                  </tr>
                  {problem?.id === a.id && (
                    <tr>
                      <td colSpan={7} className="bg-rose-50 px-4 py-3 text-sm text-rose-800">
                        <p role="alert">{problem.message}{problem.message.includes("seller first") && <> <Link href="/admin/sellers" className="font-semibold underline">Open sellers</Link></>}</p>
                      </td>
                    </tr>
                  )}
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
