import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  badge?: number;
}

/** App-style navigation floating at the bottom of the screen on phones. Hidden from the large breakpoint up. */
export default function TabBar({ label, items }: { label: string; items: TabItem[] }) {
  return (
    <nav aria-label={label} className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none">
      <ul className="pointer-events-auto mx-auto flex max-w-md rounded-[1.75rem] border border-neutral-200/70 bg-white/95 px-1 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur">
        {items.map(({ href, label: text, icon: Icon, active, badge }) => (
          <li key={href} className="flex-1 min-w-0">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex h-16 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors", active ? "text-primary-800" : "text-neutral-500 active:text-primary-700")}
            >
              <span className="relative flex h-7 items-center justify-center">
                <Icon className={cn("h-6 w-6 transition-transform", active && "scale-110")} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
                {badge ? <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white">{badge}</span> : null}
              </span>
              <span className="max-w-full truncate">{text}</span>
              {active && <span aria-hidden className="absolute bottom-1 h-1 w-5 rounded-full bg-primary-700" />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
