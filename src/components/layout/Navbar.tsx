"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Heart, MapPin, Menu, PawPrint, Search, X } from "lucide-react";
import { homeFor, type AccountRole } from "@/lib/accounts";
import { useFavorites } from "@/store/favorites";
import { cn } from "@/lib/utils";

const boardLabel: Record<AccountRole, string> = { buyer: "Dashboard", seller: "Dashboard", vet: "Vet board", admin: "Admin" };

interface NavLink {
  href: string;
  label: string;
  prefixes: string[];
}

const isCurrent = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/** The signed-in role comes from the server. Selling and saving are for buyer and seller accounts. */
export default function Navbar({ role }: { role: AccountRole | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const favoriteCount = useFavorites((s) => s.ids.length);

  const canTrade = role === "buyer" || role === "seller";
  const links: NavLink[] = [
    { href: "/marketplace", label: "Browse", prefixes: ["/marketplace", "/pets", "/farm", "/favorites"] },
    { href: "/vets", label: "Vets", prefixes: ["/vets"] },
    { href: "/marketplace?type=upcoming", label: "Pre-order", prefixes: [] },
    ...(canTrade ? [{ href: role === "seller" ? "/seller/dashboard" : "/sell", label: "Sell", prefixes: role === "seller" ? ["/seller"] : ["/sell"] }] : []),
  ];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    const q = query.trim();
    router.push(q ? `/marketplace?search=${encodeURIComponent(q)}` : "/marketplace");
  };

  return (
    <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-neutral-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3 lg:gap-4">
        <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="eFarm home">
          <span className="w-9 h-9 rounded-2xl bg-primary-600 text-white flex items-center justify-center"><PawPrint className="w-5 h-5" /></span>
          <span className="font-bold text-xl tracking-tight text-neutral-900 hidden sm:block">eFarm</span>
        </Link>

        <button type="button" className="hidden xl:flex shrink-0 items-center gap-2 rounded-full bg-white border border-neutral-200 px-4 py-2 text-sm font-medium hover:border-primary-300 transition-colors">
          <MapPin className="w-4 h-4 text-primary-600" aria-hidden /> Kigali, Rwanda <ChevronDown className="w-4 h-4 text-neutral-400" aria-hidden />
        </button>

        <form onSubmit={submit} className="flex-1 min-w-0 max-w-2xl relative" role="search">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search animals…"
            aria-label="Search animals"
            enterKeyHint="search"
            className="w-full rounded-full bg-white border border-neutral-200 pl-12 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </form>

        <nav aria-label="Main" className="hidden lg:flex items-center gap-1 shrink-0">
          {links.map((l) => {
            const current = isCurrent(pathname, l.prefixes);
            return (
              <Link key={l.label} href={l.href} aria-current={current ? "page" : undefined} className={cn("px-3 py-2 rounded-full text-sm font-semibold transition-colors", current ? "bg-primary-50 text-primary-700" : "text-neutral-700 hover:bg-primary-50 hover:text-primary-700")}>
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {canTrade && (
            <Link href="/favorites" aria-label={`Saved animals (${favoriteCount})`} className="relative hidden lg:flex w-10 h-10 rounded-full bg-white border border-neutral-200 items-center justify-center hover:border-accent-300 transition-colors">
              <Heart className="w-5 h-5 text-neutral-700" />
              {favoriteCount > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent-500 text-white text-xs font-bold flex items-center justify-center">{favoriteCount}</span>}
            </Link>
          )}
          {role ? (
            <Link href={homeFor[role]} className="hidden sm:inline-flex rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">{boardLabel[role]}</Link>
          ) : (
            <Link href="/login" className="hidden sm:inline-flex rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Sign in</Link>
          )}
          <button type="button" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open} className="lg:hidden w-11 h-11 rounded-full bg-white border border-neutral-200 flex items-center justify-center">
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-neutral-200 bg-background px-4 py-3 grid gap-1 max-h-[calc(100dvh-4rem)] overflow-y-auto">
          {[
            ...links,
            ...(canTrade ? [{ href: "/favorites", label: "Saved", prefixes: [] }] : []),
            ...(role
              ? [{ href: homeFor[role], label: boardLabel[role], prefixes: [] }]
              : [{ href: "/login", label: "Sign in", prefixes: [] }, { href: "/register", label: "Create account", prefixes: [] }]),
          ].map((l) => (
            <Link key={l.label} href={l.href} onClick={() => setOpen(false)} className="px-4 py-3.5 rounded-2xl text-base font-medium hover:bg-primary-50 active:bg-primary-50">{l.label}</Link>
          ))}
        </div>
      )}
    </header>
  );
}
