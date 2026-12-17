"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Heart, MapPin, PawPrint, Search, SlidersHorizontal } from "lucide-react";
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
    const q = query.trim();
    router.push(q ? `/marketplace?search=${encodeURIComponent(q)}` : "/marketplace");
  };

  return (
    <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-neutral-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 lg:py-0 lg:h-16 flex flex-wrap lg:flex-nowrap items-center gap-x-3 gap-y-2.5 lg:gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="eFarm home">
          <span className="w-10 h-10 lg:w-9 lg:h-9 rounded-2xl bg-primary-600 text-white flex items-center justify-center"><PawPrint className="w-5 h-5" /></span>
          <span className="font-bold text-xl tracking-tight text-neutral-900 hidden lg:block">eFarm</span>
          <span className="lg:hidden leading-tight">
            <span className="block text-[11px] text-neutral-500">Animals near</span>
            <span className="flex items-center gap-1 text-sm font-bold text-neutral-900"><MapPin className="w-3.5 h-3.5 text-primary-600" aria-hidden /> Kigali, Rwanda</span>
          </span>
        </Link>



        {canTrade && (
          <Link href="/favorites" aria-label={`Saved animals (${favoriteCount})`} className="lg:hidden ml-auto relative w-11 h-11 rounded-full bg-white border border-neutral-200 shadow-sm flex items-center justify-center">
            <Heart className="w-5 h-5 text-neutral-700" />
            {favoriteCount > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent-500 text-white text-xs font-bold flex items-center justify-center">{favoriteCount}</span>}
          </Link>
        )}
        <button type="button" className="hidden xl:flex shrink-0 items-center gap-2 rounded-full bg-white border border-neutral-200 px-4 py-2 text-sm font-medium hover:border-primary-300 transition-colors">
          <MapPin className="w-4 h-4 text-primary-600" aria-hidden /> Kigali, Rwanda <ChevronDown className="w-4 h-4 text-neutral-400" aria-hidden />
        </button>

        <div className="basis-full lg:basis-auto lg:flex-1 min-w-0 lg:max-w-2xl flex items-center gap-2">
          <form onSubmit={submit} className="flex-1 min-w-0 relative" role="search">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search animals…"
              aria-label="Search animals"
              enterKeyHint="search"
              className="w-full rounded-2xl lg:rounded-full bg-white border border-neutral-200 pl-12 pr-4 py-3 lg:py-2.5 text-sm shadow-sm lg:shadow-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </form>
          <Link href="/marketplace?filters=1" aria-label="Filters" className="lg:hidden shrink-0 w-12 h-12 rounded-2xl bg-accent-500 text-white flex items-center justify-center shadow-sm active:bg-accent-600">
            <SlidersHorizontal className="w-5 h-5" />
          </Link>
        </div>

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

        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {canTrade && (
            <Link href="/favorites" aria-label={`Saved animals (${favoriteCount})`} className="relative hidden lg:flex w-10 h-10 rounded-full bg-white border border-neutral-200 items-center justify-center hover:border-accent-300 transition-colors">
              <Heart className="w-5 h-5 text-neutral-700" />
              {favoriteCount > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-accent-500 text-white text-xs font-bold flex items-center justify-center">{favoriteCount}</span>}
            </Link>
          )}
          {role ? (
            <Link href={homeFor[role]} className="hidden lg:inline-flex rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">{boardLabel[role]}</Link>
          ) : (
            <Link href="/login" className="hidden lg:inline-flex rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Sign in</Link>
          )}

        </div>
      </div>


    </header>
  );
}
