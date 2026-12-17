"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  badge?: number;
}

interface Props {
  label: string;
  /** The few tabs that stay on the bar. */
  items: TabItem[];
  /** Everything else. When there are any, the bar ends with a "More" tab that opens them in a sheet. */
  more?: TabItem[];
  /** Shown at the bottom of the sheet, for example a sign-out button. */
  sheetFooter?: React.ReactNode;
}

const barItem = "relative flex h-16 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors";

/** App-style navigation floating at the bottom of the screen on phones. Hidden from the large breakpoint up. */
export default function TabBar({ label, items, more = [], sheetFooter }: Props) {
  const pathname = usePathname();
  // The sheet belongs to the page it was opened on, so moving to another page closes it without any effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const moreActive = more.some((m) => m.active);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenOn(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <nav aria-label={label} className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none">
        <ul className="pointer-events-auto mx-auto flex max-w-md rounded-[1.75rem] border border-neutral-200/70 bg-white/95 px-1 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur">
          {items.map(({ href, label: text, icon: Icon, active, badge }) => (
            <li key={href} className="flex-1 min-w-0">
              <Link href={href} aria-current={active ? "page" : undefined} className={cn(barItem, active ? "text-primary-800" : "text-neutral-500 active:text-primary-700")}>
                <span className="relative flex h-7 items-center justify-center">
                  <Icon className={cn("h-6 w-6 transition-transform", active && "scale-110")} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
                  {badge ? <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white">{badge}</span> : null}
                </span>
                <span className="max-w-full truncate">{text}</span>
                {active && <span aria-hidden className="absolute bottom-1 h-1 w-5 rounded-full bg-primary-700" />}
              </Link>
            </li>
          ))}
          {more.length > 0 && (
            <li className="flex-1 min-w-0">
              <button type="button" onClick={() => setOpenOn(pathname)} aria-haspopup="dialog" aria-expanded={open} className={cn(barItem, "w-full", moreActive ? "text-primary-800" : "text-neutral-500 active:text-primary-700")}>
                <span className="flex h-7 items-center justify-center"><Ellipsis className="h-6 w-6" strokeWidth={moreActive ? 2.4 : 1.8} aria-hidden /></span>
                <span>More</span>
                {moreActive && <span aria-hidden className="absolute bottom-1 h-1 w-5 rounded-full bg-primary-700" />}
              </button>
            </li>
          )}
        </ul>
      </nav>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="More options">
          <button type="button" aria-label="Close" onClick={() => setOpenOn(null)} className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-x-0 bottom-0 rounded-t-[2rem] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_40px_rgba(0,0,0,0.18)]">
            <div className="mx-auto h-1 w-10 rounded-full bg-neutral-200" aria-hidden />
            <div className="mt-3 flex items-center justify-between px-1">
              <p className="text-base font-bold">More</p>
              <button type="button" onClick={() => setOpenOn(null)} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 active:bg-neutral-200"><X className="h-5 w-5" aria-hidden /></button>
            </div>
            <ul className="mt-2 divide-y divide-neutral-100">
              {more.map(({ href, label: text, icon: Icon, active, badge }) => (
                <li key={href}>
                  <Link href={href} onClick={() => setOpenOn(null)} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-2xl px-2 py-3.5 text-[15px] font-semibold active:bg-neutral-50", active ? "text-primary-800" : "text-neutral-800")}>
                    <span className={cn("flex h-10 w-10 items-center justify-center rounded-2xl", active ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-600")}><Icon className="h-5 w-5" aria-hidden /></span>
                    <span className="flex-1">{text}</span>
                    {badge ? <span className="rounded-full bg-accent-500 px-2 py-0.5 text-xs font-bold text-white">{badge}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
            {sheetFooter && <div className="mt-2 border-t border-neutral-100 pt-2">{sheetFooter}</div>}
          </div>
        </div>
      )}
    </>
  );
}
