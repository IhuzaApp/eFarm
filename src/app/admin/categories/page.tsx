"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import AdminModal from "@/components/admin/AdminModal";
import { AdminPageHeader, Badge, DemoNotice, Panel, tableClass } from "@/components/admin/ui";
import { animalCategories } from "@/data/categories";
import { categoryOf, marketItems } from "@/lib/market";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";

interface Row {
  id: string;
  name: string;
  emoji: string;
  breeds: readonly string[];
  count: number;
  isNew: boolean;
}

const slugify = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";

/** The form inside the popup. It is only mounted while the popup is open, so it always starts empty. */
function AddCategoryForm({ existing, onAdd, onCancel }: { existing: Row[]; onAdd: (row: Row) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [breeds, setBreeds] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const id = slugify(trimmed);
    if (trimmed.length < 2 || trimmed.length > 30) return setError("Enter a name between 2 and 30 characters");
    if (existing.some((r) => r.id === id || r.name.toLowerCase() === trimmed.toLowerCase())) return setError("A category with this name already exists");
    onAdd({ id, name: trimmed, emoji: emoji.trim() || "🐾", breeds: breeds.split(",").map((b) => b.trim()).filter(Boolean), count: 0, isNew: true });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor="cat-name" className="mb-1 block text-sm font-medium text-slate-700">Name</label>
        <input id="cat-name" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} data-autofocus className={input} aria-invalid={!!error} aria-describedby={error ? "cat-error" : undefined} />
        {error && <p id="cat-error" role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
      </div>
      <div>
        <label htmlFor="cat-emoji" className="mb-1 block text-sm font-medium text-slate-700">Emoji <span className="font-normal text-slate-400">(optional)</span></label>
        <input id="cat-emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} className={input} />
      </div>
      <div>
        <label htmlFor="cat-breeds" className="mb-1 block text-sm font-medium text-slate-700">Breeds <span className="font-normal text-slate-400">(comma separated)</span></label>
        <textarea id="cat-breeds" rows={3} value={breeds} onChange={(e) => setBreeds(e.target.value)} className={input} />
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"><Plus className="h-4 w-4" aria-hidden /> Add category</button>
      </div>
    </form>
  );
}

export default function AdminCategoriesPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);
  const record = useAdminStore((s) => s.record);

  const [added, setAdded] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [justAdded, setJustAdded] = useState<string | undefined>();

  const rows: Row[] = [
    ...animalCategories.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, breeds: c.breeds, count: marketItems.filter((i) => categoryOf(i) === c.id).length, isNew: false })),
    ...added,
  ];

  const enabled = (id: string) => decisions[`category:${id}`] !== "Off";

  const toggle = (r: Row) => {
    const next = enabled(r.id) ? "Off" : "On";
    decide(`category:${r.id}`, next, { action: next === "Off" ? "Disabled category" : "Enabled category", target: r.name, area: "Categories" });
  };

  const add = (row: Row) => {
    setAdded((a) => [...a, row]);
    record({ action: "Added category", target: row.name, area: "Categories" });
    setJustAdded(row.name);
    setOpen(false);
  };

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="The animal categories buyers browse and sellers list under. Pets and farm animals share one list."
        actions={
          <button type="button" onClick={() => { setJustAdded(undefined); setOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700">
            <Plus className="h-4 w-4" aria-hidden /> Add category
          </button>
        }
      />
      <DemoNotice>Demo console. Disabled categories would be hidden from the marketplace and new-listing form once connected to the backend.</DemoNotice>
      {justAdded && <p role="status" className="mb-4 flex items-center gap-2 text-sm text-emerald-700"><Check className="h-4 w-4" aria-hidden /> {justAdded} was added in this view (demo only, not saved).</p>}

      <Panel title={`${rows.length} categories`} flush>
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Category</th>
                <th className={`${tableClass.th} text-right`}>Listings</th>
                <th className={tableClass.th}>Breeds</th>
                <th className={tableClass.th}>Visible</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const on = enabled(r.id);
                return (
                  <tr key={r.id} className={cn(tableClass.row, !on && "opacity-60")}>
                    <td className={tableClass.td}>
                      <p className="font-semibold text-slate-900"><span aria-hidden className="mr-2">{r.emoji}</span>{r.name} {r.isNew && <Badge tone="indigo" className="ml-1">New</Badge>}</p>
                      <p className="text-xs text-slate-500">{r.id}</p>
                    </td>
                    <td className={`${tableClass.td} text-right`}>{r.count}</td>
                    <td className={tableClass.td}>
                      <div className="flex max-w-lg flex-wrap gap-1">
                        {r.breeds.length ? r.breeds.map((b) => <Badge key={b}>{b}</Badge>) : <span className="text-xs text-slate-400">No breeds yet</span>}
                      </div>
                    </td>
                    <td className={tableClass.td}>
                      <button type="button" role="switch" aria-checked={on} aria-label={`${r.name} visible`} onClick={() => toggle(r)} className={cn("h-6 w-10 rounded-full p-0.5 transition-colors", on ? "bg-indigo-600" : "bg-slate-300")}>
                        <span className={cn("block h-5 w-5 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <AdminModal open={open} onClose={() => setOpen(false)} title="Add a category" description="For example Turkeys, Bees or Horses.">
        <AddCategoryForm existing={rows} onAdd={add} onCancel={() => setOpen(false)} />
      </AdminModal>
    </>
  );
}
