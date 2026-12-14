"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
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

export default function AdminCategoriesPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const decide = useAdminStore((s) => s.decide);
  const record = useAdminStore((s) => s.record);

  const [added, setAdded] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [breeds, setBreeds] = useState("");
  const [error, setError] = useState("");

  const rows: Row[] = [
    ...animalCategories.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, breeds: c.breeds, count: marketItems.filter((i) => categoryOf(i) === c.id).length, isNew: false })),
    ...added,
  ];

  const enabled = (id: string) => decisions[`category:${id}`] !== "Off";

  const toggle = (r: Row) => {
    const next = enabled(r.id) ? "Off" : "On";
    decide(`category:${r.id}`, next, { action: next === "Off" ? "Disabled category" : "Enabled category", target: r.name, area: "Categories" });
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const id = slugify(trimmed);
    if (trimmed.length < 2 || trimmed.length > 30) return setError("Enter a name between 2 and 30 characters");
    if (rows.some((r) => r.id === id || r.name.toLowerCase() === trimmed.toLowerCase())) return setError("A category with this name already exists");
    setError("");
    const list = breeds.split(",").map((b) => b.trim()).filter(Boolean);
    setAdded((a) => [...a, { id, name: trimmed, emoji: emoji.trim() || "🐾", breeds: list, count: 0, isNew: true }]);
    record({ action: "Added category", target: trimmed, area: "Categories" });
    setName(""); setEmoji(""); setBreeds("");
  };

  return (
    <>
      <AdminPageHeader title="Categories" description="The animal categories buyers browse and sellers list under. Pets and farm animals share one list." />
      <DemoNotice>Demo console. Disabled categories would be hidden from the marketplace and new-listing form once connected to the backend.</DemoNotice>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title={`${rows.length} categories`} className="xl:col-span-2" flush>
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
                        <div className="flex max-w-sm flex-wrap gap-1">
                          {r.breeds.length ? r.breeds.map((b) => <Badge key={b}>{b}</Badge>) : <span className="text-xs text-slate-400">No breeds yet</span>}
                        </div>
                      </td>
                      <td className={tableClass.td}>
                        <button type="button" role="switch" aria-checked={on} aria-label={`${r.name} visible`} onClick={() => toggle(r)} className={cn("w-10 h-6 rounded-full p-0.5 transition-colors", on ? "bg-indigo-600" : "bg-slate-300")}>
                          <span className={cn("block w-5 h-5 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Add a category" description="For example Turkeys, Bees or Horses.">
          <form onSubmit={add} noValidate className="space-y-4">
            <div>
              <label htmlFor="cat-name" className="block text-sm font-medium text-slate-700 mb-1">Name</label>
              <input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} className={input} aria-invalid={!!error} />
              {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
            </div>
            <div>
              <label htmlFor="cat-emoji" className="block text-sm font-medium text-slate-700 mb-1">Emoji (optional)</label>
              <input id="cat-emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} className={input} />
            </div>
            <div>
              <label htmlFor="cat-breeds" className="block text-sm font-medium text-slate-700 mb-1">Breeds (comma separated)</label>
              <textarea id="cat-breeds" rows={3} value={breeds} onChange={(e) => setBreeds(e.target.value)} className={input} />
            </div>
            <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"><Plus className="w-4 h-4" aria-hidden /> Add category</button>
            {added.length > 0 && <p role="status" className="flex items-center gap-2 text-sm text-emerald-700"><Check className="w-4 h-4" aria-hidden /> Added in this view (demo only, not saved)</p>}
          </form>
        </Panel>
      </div>
    </>
  );
}
