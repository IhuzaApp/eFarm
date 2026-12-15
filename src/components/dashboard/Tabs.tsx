"use client";

import { createContext, useContext, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: string;
  content: React.ReactNode;
}

const TabsContext = createContext<((id: string) => void) | null>(null);

/** A button that opens one of the tabs on the page, for use anywhere inside `Tabs`. */
export function TabLink({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) {
  const select = useContext(TabsContext);
  return (
    <button type="button" onClick={() => { select?.(to); document.getElementById(`tab-${to}`)?.focus(); }} className={className}>
      {children}
    </button>
  );
}

/**
 * Tabs for a page of settings. Every panel stays mounted and only the chosen one is shown, so typing in a form
 * is not lost when someone looks at another tab. Arrow keys, Home and End move between tabs.
 * Anything passed as `before` is shown above the tabs and can open a tab with `TabLink`.
 */
export default function Tabs({ tabs, label, before }: { tabs: TabItem[]; label: string; before?: React.ReactNode }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  const move = (to: number) => {
    const next = tabs[(to + tabs.length) % tabs.length];
    setActive(next.id);
    buttons.current[next.id]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === "ArrowRight") move(index + 1);
    else if (e.key === "ArrowLeft") move(index - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(tabs.length - 1);
    else return;
    e.preventDefault();
  };

  return (
    <TabsContext.Provider value={setActive}>
      {before && <div className="mb-6 space-y-4">{before}</div>}
      <div>
        <div role="tablist" aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b border-neutral-200">
        {tabs.map((t, i) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              ref={(el) => { buttons.current[t.id] = el; }}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
                selected ? "border-primary-600 text-primary-700" : "border-transparent text-neutral-600 hover:text-neutral-900",
              )}
            >
              {t.label}
            </button>
          );
        })}
        </div>
        {tabs.map((t) => (
          <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={t.id !== active} className="space-y-6">
            {t.content}
          </div>
        ))}
      </div>
    </TabsContext.Provider>
  );
}
