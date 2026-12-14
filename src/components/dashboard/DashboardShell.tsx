"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes, CalendarDays, ClipboardList, LayoutDashboard, Package, PawPrint, Search,
  Settings, ShieldCheck, Store, Stethoscope, Tractor, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import TabBar from "@/components/layout/TabBar";

const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  pets: PawPrint,
  records: Stethoscope,
  orders: Package,
  store: Store,
  listings: ClipboardList,
  verify: ShieldCheck,
  users: Users,
  calendar: CalendarDays,
  wallet: Wallet,
  settings: Settings,
  farm: Tractor,
  inventory: Boxes,
  search: Search,
};

export interface NavItem {
  href: string;
  label: string;
  /** Shorter text for the phone tab bar, where space is tight. */
  short?: string;
  icon: keyof typeof icons;
  /** Other URL prefixes that should also highlight this item. */
  also?: string[];
}

interface Props {
  heading: string;
  role: string;
  name: string;
  initials: string;
  nav: NavItem[];
  children: React.ReactNode;
}

export default function DashboardShell({ heading, role, name, initials, nav, children }: Props) {
  const pathname = usePathname();
  // The most specific matching nav item wins, so nested routes don't highlight two entries.
  const matchLength = (n: NavItem): number => {
    const candidates = [n.href, ...(n.also ?? [])];
    const hits = candidates.filter((c) => pathname === c || (c !== nav[0].href && pathname.startsWith(`${c}/`)));
    return hits.length ? Math.max(...hits.map((c) => c.length)) : -1;
  };
  const best = nav.reduce<{ href: string | undefined; score: number }>(
    (acc, n) => (matchLength(n) > acc.score ? { href: n.href, score: matchLength(n) } : acc),
    { href: undefined, score: -1 },
  );
  const isActive = (href: string) => href === best.href;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-8 grid gap-4 lg:gap-6 lg:grid-cols-[16rem_1fr]">
      <div className="lg:hidden flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-soft">
        <span className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white text-sm font-bold flex items-center justify-center">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight truncate">{name}</p>
          <p className="text-xs text-neutral-500 truncate">{role}</p>
        </div>
      </div>

      <aside className="hidden lg:block">
        <div className="bg-white rounded-3xl p-4 shadow-soft lg:sticky lg:top-24">
          <div className="flex items-center gap-3 p-2">
            <span className="w-11 h-11 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center">{initials}</span>
            <div className="min-w-0">
              <p className="font-semibold truncate">{name}</p>
              <p className="text-xs text-neutral-500">{role}</p>
            </div>
          </div>
          <p className="sr-only">{heading}</p>
          <nav aria-label={heading} className="mt-3 flex flex-col gap-1">
            {nav.map(({ href, label, icon }) => {
              const Icon = icons[icon];
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors",
                    active ? "bg-primary-600 text-white" : "text-neutral-700 hover:bg-primary-50",
                  )}
                >
                  <Icon className="w-5 h-5" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>

      <TabBar label={heading} items={nav.map(({ href, label, short, icon }) => ({ href, label: short ?? label, icon: icons[icon], active: isActive(href) }))} />
    </div>
  );
}
