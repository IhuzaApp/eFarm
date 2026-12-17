"use client";

import { Fragment } from "react";
import { setCategoryEnabledAction } from "@/app/actions/adminData";
import { AdminPageHeader, Badge, Panel, tableClass } from "@/components/admin/ui";
import { RowProblem, useAdminAction } from "@/components/admin/useAdminAction";
import { cn } from "@/lib/utils";
import type { AdminCategoryRow } from "@/types/adminData";

export default function CategoriesView({ categories }: { categories: AdminCategoryRow[] }) {
  const { run, pending, problem } = useAdminAction();

  return (
    <>
      <AdminPageHeader title="Categories" description="The animal categories buyers browse and sellers list under. A category you switch off is hidden from the marketplace and can't be registered or listed until you switch it back on." />

      <Panel title={`${categories.length} categories`} flush>
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Category</th>
                <th className={`${tableClass.th} text-right`}>Animals</th>
                <th className={`${tableClass.th} text-right`}>Live listings</th>
                <th className={tableClass.th}>Breeds</th>
                <th className={tableClass.th}>Visible</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <Fragment key={c.id}>
                  <tr className={cn(tableClass.row, !c.enabled && "opacity-60")}>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900"><span aria-hidden className="mr-2">{c.emoji}</span>{c.name}</p>
                      <p className="text-xs text-slate-500">{c.group === "pet" ? "Pets" : "Farm animals"}</p>
                    </td>
                    <td className={`${tableClass.td} text-right`}>{c.animals}</td>
                    <td className={`${tableClass.td} text-right`}>{c.listings}</td>
                    <td className={tableClass.td}>
                      <div className="flex max-w-lg flex-wrap gap-1">
                        {c.breeds.length ? c.breeds.map((b) => <Badge key={b}>{b}</Badge>) : <span className="text-xs text-slate-400">No breeds listed</span>}
                      </div>
                    </td>
                    <td className={tableClass.td}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={c.enabled}
                        aria-label={`${c.name} visible`}
                        disabled={pending}
                        onClick={() => run(c.id, () => setCategoryEnabledAction(c.id, !c.enabled))}
                        className={cn("h-6 w-10 rounded-full p-0.5 transition-colors disabled:opacity-60", c.enabled ? "bg-indigo-600" : "bg-slate-300")}
                      >
                        <span className={cn("block h-5 w-5 rounded-full bg-white shadow transition-transform", c.enabled && "translate-x-4")} />
                      </button>
                    </td>
                  </tr>
                  {problem?.id === c.id && <RowProblem colSpan={5} message={problem.message} />}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
