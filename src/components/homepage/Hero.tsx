"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, MapPin, Search, ShieldCheck } from "lucide-react";

export default function Hero() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (search.trim()) p.set("search", search.trim());
    if (location.trim()) p.set("location", location.trim());
    router.push(`/marketplace${p.size ? `?${p}` : ""}`);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 relative overflow-hidden sm:rounded-[2rem] sm:bg-primary-600 text-neutral-900 sm:text-white sm:p-12">
          <span aria-hidden className="hidden sm:block absolute -right-6 -bottom-8 text-[10rem] leading-none opacity-20 select-none">🐕</span>
          <span aria-hidden className="hidden sm:block absolute right-44 top-6 text-6xl opacity-20 select-none">🐔</span>
          <span aria-hidden className="hidden sm:block absolute right-24 bottom-28 text-5xl opacity-20 select-none">🐐</span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.15] sm:leading-[1.1] max-w-xl">
            Find your next animal, <span className="text-primary-600 sm:text-accent-300">all in one place.</span>
          </h1>
          <p className="hidden sm:block mt-4 text-primary-50 max-w-lg">
            Buy or adopt one animal, order a whole batch, or pre-order upcoming hatches and births. Check the health records and choose delivery or pickup.
          </p>

          <form onSubmit={submit} className="hidden sm:flex mt-8 flex-col sm:flex-row gap-2 bg-white rounded-3xl sm:rounded-full p-2 max-w-2xl shadow-lift">
            <label className="flex-1 relative">
              <span className="sr-only">Animal, breed or seller</span>
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" aria-hidden />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Animal, breed or seller" className="w-full rounded-full pl-12 pr-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:outline-none" />
            </label>
            <label className="flex-1 relative sm:border-l sm:border-neutral-200">
              <span className="sr-only">City or region</span>
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" aria-hidden />
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City or region" className="w-full rounded-full pl-12 pr-4 py-3 text-neutral-900 placeholder:text-neutral-400 focus:outline-none" />
            </label>
            <button type="submit" className="rounded-full bg-accent-500 hover:bg-accent-600 px-7 py-3 font-semibold transition-colors">Search</button>
          </form>

          <div className="hidden sm:flex mt-5 flex-wrap gap-2 text-sm">
            <Link href="/marketplace?type=sale" className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200 bg-white text-neutral-800 shadow-sm sm:border-0 sm:shadow-none sm:bg-white/15 sm:text-white hover:bg-neutral-50 sm:hover:bg-white/25 px-4 py-2 sm:py-1.5 transition-colors">🛒 Buy</Link>
            <Link href="/marketplace?type=adoption" className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200 bg-white text-neutral-800 shadow-sm sm:border-0 sm:shadow-none sm:bg-white/15 sm:text-white hover:bg-neutral-50 sm:hover:bg-white/25 px-4 py-2 sm:py-1.5 transition-colors">💚 Adopt</Link>
            <Link href="/marketplace?type=batch" className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200 bg-white text-neutral-800 shadow-sm sm:border-0 sm:shadow-none sm:bg-white/15 sm:text-white hover:bg-neutral-50 sm:hover:bg-white/25 px-4 py-2 sm:py-1.5 transition-colors">📦 Order a batch</Link>
            <Link href="/marketplace?type=upcoming" className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200 bg-white text-neutral-800 shadow-sm sm:border-0 sm:shadow-none sm:bg-white/15 sm:text-white hover:bg-neutral-50 sm:hover:bg-white/25 px-4 py-2 sm:py-1.5 transition-colors">🐣 Pre-order hatches &amp; births</Link>
          </div>
        </div>

        <div className="hidden sm:grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Link href="/marketplace?type=adoption" className="group relative overflow-hidden rounded-[2rem] bg-accent-100 p-6 sm:p-7 min-w-[82%] snap-start shrink-0 sm:min-w-0 hover:shadow-lift transition-shadow">
            <ShieldCheck className="w-8 h-8 text-accent-600" aria-hidden />
            <h2 className="mt-3 text-xl font-bold text-neutral-900">Adopt, don&apos;t shop</h2>
            <p className="mt-1 text-sm text-neutral-700">Give a rescue a home. Verified shelters, transparent fees.</p>
            <span className="mt-4 inline-block rounded-full bg-accent-500 text-white px-4 py-1.5 text-sm font-semibold group-hover:bg-accent-600 transition-colors">See adoptions →</span>
            <span aria-hidden className="absolute -right-3 -bottom-4 text-7xl opacity-30">🐈</span>
          </Link>
          <Link href="/marketplace?type=upcoming" className="group relative overflow-hidden rounded-[2rem] bg-primary-100 p-6 sm:p-7 min-w-[82%] snap-start shrink-0 sm:min-w-0 hover:shadow-lift transition-shadow">
            <CalendarClock className="w-8 h-8 text-primary-700" aria-hidden />
            <h2 className="mt-3 text-xl font-bold text-neutral-900">Pre-order ahead</h2>
            <p className="mt-1 text-sm text-neutral-700">Reserve upcoming hatches and births, and tell the seller when you want them.</p>
            <span className="mt-4 inline-block rounded-full bg-primary-600 text-white px-4 py-1.5 text-sm font-semibold group-hover:bg-primary-700 transition-colors">See what&apos;s coming →</span>
            <span aria-hidden className="absolute -right-3 -bottom-4 text-7xl opacity-30">🐣</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
