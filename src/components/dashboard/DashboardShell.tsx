"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes, CalendarDays, ClipboardList, LayoutDashboard, LogOut, Package, PawPrint, Search,
  Settings, ShieldCheck, Store, Stethoscope, Syringe, Tractor, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/actions/auth";
import TabBar from "@/components/layout/TabBar";

const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  pets: PawPrint,
  records: Stethoscope,
  vaccine: Syringe,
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
  /** On a phone this item goes in the "More" sheet instead of the bottom bar, so the bar keeps only a few tabs. */
  more?: boolean;
}

/**
 * Pages that belong to one thing, such as one animal. Inside `${prefix}/<id>` the sidebar adds a group with these
 * items, each at `${prefix}/<id>${suffix}`, so the person can move between the sections of that animal.
 */
export interface NavContext {
  prefix: string;
  /** Where the phone tab bar's last tab goes, to leave the item. */
  back: { href: string; label: string; icon: keyof typeof icons };
  items: { suffix: string; label: string; short?: string; icon: keyof typeof icons }[];
}

interface Props {
  heading: string;
  role: string;
  name: string;
  initials: string;
  nav: NavItem[];
  context?: NavContext;
  children: React.ReactNode;
}

export default function DashboardShell({ heading, role, name, initials, nav, context, children }: Props) {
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

  // Inside one item (for example one animal) the sidebar also lists that item's own sections.
  const itemId = context && pathname.startsWith(`${context.prefix}/`) ? pathname.slice(context.prefix.length + 1).split("/")[0] : undefined;
  const itemBase = context && itemId ? `${context.prefix}/${itemId}` : undefined;
  const itemLinks = context && itemBase ? context.items.map((i) => ({ ...i, href: `${itemBase}${i.suffix}`, active: pathname === `${itemBase}${i.suffix}` })) : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-8 grid gap-4 lg:gap-6 lg:grid-cols-[16rem_1fr]">
      <div className="lg:hidden flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-soft">
        <span className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white text-sm font-bold flex items-center justify-center">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight truncate">{name}</p>
          <p className="text-xs text-neutral-500 truncate">{role}</p>
        </div>
        <form action={signOut}><button type="submit" className="rounded-full px-3 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100">Sign out</button></form>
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
          {context && itemBase && (
            <nav aria-label="This animal" className="mt-4 flex flex-col gap-1 border-t border-neutral-100 pt-4">
              <p className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Animal <span className="font-mono normal-case tracking-normal text-neutral-500">{decodeURIComponent(itemId ?? "")}</span></p>
              {itemLinks.map(({ href, label, icon, active }) => {
                const Icon = icons[icon];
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
          )}
          <form action={signOut} className="mt-3 border-t border-neutral-100 pt-3">
            <button type="submit" className="w-full rounded-2xl px-4 py-2.5 text-left text-sm font-semibold text-neutral-600 hover:bg-neutral-50">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>

      <TabBar
        label={heading}
        items={
          context && itemBase
            ? [
                ...itemLinks.map(({ href, label, short, icon, active }) => ({ href, label: short ?? label, icon: icons[icon], active })),
                { href: context.back.href, label: context.back.label, icon: icons[context.back.icon], active: false },
              ]
            : nav.filter((n) => !n.more).map(({ href, label, short, icon }) => ({ href, label: short ?? label, icon: icons[icon], active: isActive(href) }))
        }
        more={context && itemBase ? [] : nav.filter((n) => n.more).map(({ href, label, icon }) => ({ href, label, icon: icons[icon], active: isActive(href) }))}
        sheetFooter={
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-2xl px-2 py-3.5 text-left text-[15px] font-semibold text-rose-700 active:bg-rose-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50"><LogOut className="h-5 w-5" aria-hidden /></span> Sign out
            </button>
          </form>
        }
      />
    </div>
  );
}
