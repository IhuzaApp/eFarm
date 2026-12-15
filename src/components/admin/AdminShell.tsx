"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, Bell, ChevronUp, ClipboardCheck, ExternalLink, Landmark, LayoutGrid, Menu, Package, PawPrint, Radio,
  ScrollText, Search, Settings, Stethoscope, Store, Syringe, Tags, Users, X, type LucideIcon,
} from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { usePendingCounts, type ServerCounts } from "@/store/admin";
import { cn } from "@/lib/utils";

type CountKey = "sellers" | "users" | "vets" | "animals" | "listings" | "records" | "payouts" | "orders";

interface NavEntry {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: CountKey;
}

interface NavGroup {
  id: string;
  title?: string;
  items: NavEntry[];
}

const groups: NavGroup[] = [
  {
    id: "main",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutGrid },
      { href: "/admin/sellers", label: "Sellers", icon: Store, count: "sellers" },
      { href: "/admin/listings", label: "Listings", icon: ClipboardCheck, count: "listings" },
    ],
  },
  {
    id: "registry",
    title: "Registry",
    items: [
      { href: "/admin/animals", label: "Animals", icon: PawPrint, count: "animals" },
      { href: "/admin/veterinarians", label: "Veterinarians", icon: Stethoscope, count: "vets" },
      { href: "/admin/health", label: "Health & activity", icon: Activity },
      { href: "/admin/health-records", label: "Health records", icon: Syringe, count: "records" },
    ],
  },
  {
    id: "operations",
    title: "Operations",
    items: [
      { href: "/admin/users", label: "Users", icon: Users, count: "users" },
      { href: "/admin/orders", label: "Orders", icon: Package, count: "orders" },
      { href: "/admin/finance", label: "Finance", icon: Landmark, count: "payouts" },
      { href: "/admin/gateways", label: "Payment gateways", icon: Radio },
    ],
  },
  {
    id: "platform",
    title: "Platform",
    items: [
      { href: "/admin/categories", label: "Categories", icon: Tags },
      { href: "/admin/audit-log", label: "Audit log", icon: ScrollText },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

const allItems = groups.flatMap((g) => g.items);
const countText = (n: number) => (n > 99 ? "99+" : String(n));

interface AdminShellProps {
  children: React.ReactNode;
  admin: { name: string; initials: string };
  serverCounts: ServerCounts;
}

export default function AdminShell({ children, admin, serverCounts }: AdminShellProps) {
  const pathname = usePathname();
  const counts = usePendingCounts(serverCounts);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<Record<string, boolean>>({});

  const totalPending = Object.values(counts).reduce((n, c) => n + c, 0);
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const results = q ? allItems.filter((i) => i.label.toLowerCase().includes(q)) : [];

  const renderItem = ({ href, label, icon: Icon, count }: NavEntry) => {
    const active = isActive(href);
    const n = count ? counts[count] : 0;
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={() => { setOpen(false); setQuery(""); }}
          aria-current={active ? "page" : undefined}
          className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", active ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900")}
        >
          <Icon className="w-4 h-4 shrink-0" aria-hidden />
          <span className="flex-1">{label}</span>
          {n > 0 && <span className="text-xs font-semibold text-neutral-500">{countText(n)}</span>}
        </Link>
      </li>
    );
  };

  return (
    <div className="flex min-h-screen flex-1 bg-neutral-100 text-neutral-900 lg:h-screen">
      {open && <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-neutral-900/40 lg:hidden" />}

      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-neutral-200 bg-white transition-transform lg:static lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <Link href="/admin" className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white"><PawPrint className="w-4 h-4" aria-hidden /></span>
            <span className="text-base font-bold tracking-tight">eFarm</span>
          </Link>
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 lg:hidden"><X className="w-5 h-5" /></button>
        </div>

        <div className="px-3 pb-3">
          <label className="relative block">
            <span className="sr-only">Search the console</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-12 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-300"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-neutral-200 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">⌘K</kbd>
          </label>
        </div>

        <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
          {q ? (
            <ul className="space-y-0.5">
              {results.length > 0 ? results.map(renderItem) : <li className="px-3 py-2 text-sm text-neutral-500">No pages match.</li>}
            </ul>
          ) : (
            groups.map((g) => (
              <div key={g.id} className={cn(g.title && "mt-5")}>
                {g.title && (
                  <button
                    type="button"
                    onClick={() => setClosed((c) => ({ ...c, [g.id]: !c[g.id] }))}
                    aria-expanded={!closed[g.id]}
                    className="mb-1 flex w-full items-center justify-between px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-600"
                  >
                    {g.title}
                    <ChevronUp className={cn("h-3.5 w-3.5 transition-transform", closed[g.id] && "rotate-180")} aria-hidden />
                  </button>
                )}
                {!closed[g.id] && <ul className="space-y-0.5">{g.items.map(renderItem)}</ul>}
              </div>
            ))
          )}
        </nav>

        <div className="border-t border-neutral-100 p-3">
          <Link href="/" className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden /> View public site
          </Link>
          <form action={signOut}>
            <button type="submit" className="mb-2 w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900">Sign out</button>
          </form>
          <div className="flex items-center gap-2.5 px-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">{admin.initials}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{admin.name}</span>
            <Link href="/admin" aria-label={`${totalPending} items need attention`} className="relative rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100">
              <Bell className="h-4 w-4" />
              {totalPending > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-rose-500" />}
            </Link>
            <Link href="/admin/settings" aria-label="Settings" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"><Settings className="h-4 w-4" /></Link>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center gap-3 border-b border-neutral-200 bg-white px-4 lg:hidden">
          <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} className="rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100"><Menu className="h-5 w-5" /></button>
          <span className="text-sm font-semibold">Admin console</span>
          <Link href="/admin" aria-label={`${totalPending} items need attention`} className="relative ml-auto rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100">
            <Bell className="h-5 w-5" />
            {totalPending > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />}
          </Link>
        </header>
        <div className="min-w-0 flex-1 p-4 lg:overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
