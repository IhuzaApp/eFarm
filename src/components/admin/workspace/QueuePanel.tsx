"use client";

import { useState } from "react";
import { ListChecks, ListFilter, Maximize2, Minimize2, Search, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { queueKinds, type QueueItem, type QueueKind, type QueueTone } from "@/lib/adminQueue";

export type KindFilter = "All" | QueueKind;

const chipTones: Record<QueueTone, string> = {
  success: "bg-emerald-600",
  warning: "bg-amber-500",
  danger: "bg-rose-600",
  info: "bg-sky-600",
  neutral: "bg-neutral-700",
};

export function SolidChip({ tone, children }: { tone: QueueTone; children: React.ReactNode }) {
  return <span className={cn("inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white", chipTones[tone])}>{children}</span>;
}

const waitingLabel = (days: number) => (days === 0 ? "New today" : `${days} day${days === 1 ? "" : "s"} waiting`);

// Plural labels for the filter chips
const kindLabels: Record<KindFilter, string> = {
  All: "All",
  Payment: "Payments",
  Order: "Orders",
  Animal: "Animals",
  Account: "Accounts",
  "Health record": "Records",
  Payout: "Payouts",
  Dispute: "Disputes",
};

interface Props {
  items: QueueItem[];
  selectedKey?: string;
  onSelect: (key: string) => void;
  kind: KindFilter;
  onKind: (k: KindFilter) => void;
  counts: Record<KindFilter, number>;
  open: boolean;
  onToggle: () => void;
}

export default function QueuePanel({ items, selectedKey, onSelect, kind, onKind, counts, open, onToggle }: Props) {
  const [showFilters, setShowFilters] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState("");

  if (!open) {
    return (
      <button type="button" onClick={onToggle} aria-expanded={false} aria-label={`Expand queue, ${counts.All} waiting`} className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold shadow-md hover:bg-neutral-50">
        <ListChecks className="w-4 h-4" aria-hidden /> Queue
        <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-xs font-bold text-white">{counts.All}</span>
        <Maximize2 className="w-3.5 h-3.5 text-neutral-400" aria-hidden />
      </button>
    );
  }

  const q = query.trim().toLowerCase();
  const visible = items.filter((i) => !q || `${i.title} ${i.subtitle} ${i.request}`.toLowerCase().includes(q));

  return (
    <section aria-label="Moderation queue" className="flex max-h-[34rem] min-h-0 flex-1 flex-col rounded-2xl border border-neutral-200 bg-white shadow-lg xl:max-h-none">
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-900">Queue <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-xs font-bold text-white">{counts.All}</span></h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100", (showFilters || kind !== "All") && "bg-neutral-100")}>
            <ListFilter className="w-3.5 h-3.5" aria-hidden /> Filters{kind !== "All" && <span className="text-neutral-400">1</span>}
          </button>
          <button type="button" onClick={() => setShowSearch(!showSearch)} aria-label="Search the queue" aria-expanded={showSearch} className={cn("rounded-lg p-1.5 hover:bg-neutral-100", showSearch && "bg-neutral-100")}>
            <Search className="w-4 h-4" />
          </button>
          <button type="button" onClick={onToggle} aria-expanded aria-label="Minimize queue" className="rounded-lg p-1.5 hover:bg-neutral-100">
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {showSearch && (
        <div className="px-4 pb-3">
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the queue…" aria-label="Search the queue" className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400" />
        </div>
      )}

      {showFilters && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-3" role="tablist" aria-label="Queue type">
          {(["All", ...queueKinds] as KindFilter[]).map((k) => (
            <button key={k} role="tab" aria-selected={kind === k} onClick={() => onKind(k)} className={cn("rounded-full border px-3 py-1 text-xs font-medium transition-colors", kind === k ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 hover:bg-neutral-50")}>
              {kindLabels[k]} <span className="opacity-60">{counts[k]}</span>
            </button>
          ))}
        </div>
      )}

      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {visible.length === 0 && <li className="px-4 py-12 text-center text-sm text-neutral-500">{items.length === 0 ? "Nothing is waiting. You are all caught up." : "No items match."}</li>}
        {visible.map((i) => {
          const selected = i.key === selectedKey;
          return (
            <li key={i.key}>
              <button type="button" onClick={() => onSelect(i.key)} aria-current={selected} className={cn("w-full rounded-xl border-b border-neutral-100 px-3 py-3 text-left transition-colors", selected ? "bg-neutral-100" : "hover:bg-neutral-50")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-neutral-900"><span className="truncate">{i.title}</span> <SolidChip tone={i.chip.tone}>{i.chip.label}</SolidChip></p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500">{i.subtitle}</p>
                  </div>
                  <p className="shrink-0 text-xs text-neutral-600">{i.stat}</p>
                </div>
                <p className="mt-2 text-sm font-semibold text-neutral-900">{i.request}</p>
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-neutral-100 pt-2 text-[10px] font-semibold uppercase tracking-wide">
                  {i.alert ? <span className="flex min-w-0 items-center gap-1 text-neutral-700"><TriangleAlert className="w-3 h-3 shrink-0 text-amber-500" aria-hidden /><span className="truncate">{i.alert}</span></span> : <span className="text-neutral-400">{i.kind}</span>}
                  <span className={cn("flex shrink-0 items-center gap-1", i.waitingDays >= 3 ? "text-amber-700" : "text-neutral-400")}>
                    {i.waitingDays >= 3 && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}{waitingLabel(i.waitingDays)}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
