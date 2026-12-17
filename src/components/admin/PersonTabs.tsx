"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Tabs for a detail page. The content is built on the server and passed in, so switching tabs does not fetch anything. */
export default function PersonTabs({ tabs }: { tabs: { id: string; label: string; content: React.ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  return (
    <div>
      <div role="tablist" aria-label="Sections" className="flex gap-6 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={cn("-mb-px border-b-2 pb-3 text-sm transition-colors", active === t.id ? "border-slate-900 font-semibold text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-6">{tabs.map((t) => <div key={t.id} role="tabpanel" hidden={active !== t.id}>{t.content}</div>)}</div>
    </div>
  );
}
