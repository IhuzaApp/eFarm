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

/** App-style navigation fixed to the bottom of the screen on phones. Hidden from the large breakpoint up. */
export default function TabBar({ label, items }: { label: string; items: TabItem[] }) {
  return (
    <nav
      aria-label={label}
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-xl">
        {items.map(({ href, label: text, icon: Icon, active, badge }) => (
          <li key={href} className="flex-1 min-w-0">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition-colors", active ? "text-primary-700" : "text-neutral-500 active:text-primary-700")}
            >
              <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-primary-100")}>
                <Icon className="h-5 w-5" aria-hidden />
                {badge ? <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white">{badge}</span> : null}
              </span>
              <span className="max-w-full truncate">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
