"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import FarmListingCard from "@/components/farm/FarmListingCard";
import { EmptyState } from "@/components/farm/StateViews";
import PetCard from "@/components/marketplace/PetCard";
import { animalCategories } from "@/data/categories";
import {
  availabilityRank, breedOf, categoryOf, itemKey, locationOf, marketType,
  parseMarketType, priceOf, ratingOf, searchTextOf, verifiedOf, type MarketItem, type MarketType,
} from "@/lib/market";
import { cn } from "@/lib/utils";

type TypeFilter = "all" | MarketType;

const typeTabs: { id: TypeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sale", label: "For sale" },
  { id: "adoption", label: "Adoption" },
  { id: "batch", label: "Batches" },
  { id: "upcoming", label: "Pre-order" },
];

const field = "w-full px-4 py-2.5 rounded-2xl border border-neutral-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

// Adoption listings have no price, so they always sort last when sorting by price.
const comparePrice = (a: MarketItem, b: MarketItem, dir: 1 | -1): number => {
  const pa = priceOf(a);
  const pb = priceOf(b);
  if (pa === undefined && pb === undefined) return 0;
  if (pa === undefined) return 1;
  if (pb === undefined) return -1;
  return dir * (pa - pb);
};

export default function MarketplaceContent({ items }: { items: MarketItem[] }) {
  const params = useSearchParams();

  const [search, setSearch] = useState(params.get("search") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "all");
  const [type, setType] = useState<TypeFilter>(parseMarketType(params.get("type")));
  const [showFilters, setShowFilters] = useState(params.get("filters") === "1");
  // The header search and the Pre-order tab change the address while this page stays open, so the choices follow the address.
  const [seenAddress, setSeenAddress] = useState(params.toString());
  if (params.toString() !== seenAddress) {
    setSeenAddress(params.toString());
    setSearch(params.get("search") ?? "");
    setCategory(params.get("category") ?? "all");
    setType(parseMarketType(params.get("type")));
    if (params.get("filters") === "1") setShowFilters(true);
  }
  const [breed, setBreed] = useState("all");
  const [location, setLocation] = useState(params.get("location") ?? "");
  const [maxPrice, setMaxPrice] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState("newest");

  const breedOptions = useMemo(
    () => [...new Set(items.filter((i) => category === "all" || categoryOf(i) === category).map(breedOf))].sort(),
    [items, category],
  );

  const { results, typeCounts } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = location.trim().toLowerCase();
    const cap = maxPrice.trim() === "" ? Infinity : Number(maxPrice);

    const matchesOthers = items.filter((i) => {
      if (q && !searchTextOf(i).toLowerCase().includes(q)) return false;
      if (category !== "all" && categoryOf(i) !== category) return false;
      if (breed !== "all" && breedOf(i) !== breed) return false;
      if (loc && !locationOf(i).toLowerCase().includes(loc)) return false;
      const price = priceOf(i);
      if (Number.isFinite(cap) && price !== undefined && price > cap) return false;
      if (verifiedOnly && !verifiedOf(i)) return false;
      return true;
    });

    const counts: Record<TypeFilter, number> = {
      all: matchesOthers.length,
      sale: matchesOthers.filter((i) => marketType(i) === "sale").length,
      adoption: matchesOthers.filter((i) => marketType(i) === "adoption").length,
      batch: matchesOthers.filter((i) => marketType(i) === "batch").length,
      upcoming: matchesOthers.filter((i) => marketType(i) === "upcoming").length,
    };

    const sorted = matchesOthers
      .filter((i) => type === "all" || marketType(i) === type)
      .sort((a, b) => {
        if (sortBy === "price-low") return comparePrice(a, b, 1);
        if (sortBy === "price-high") return comparePrice(a, b, -1);
        if (sortBy === "soonest") return availabilityRank(a) - availabilityRank(b);
        if (sortBy === "rating") return ratingOf(b) - ratingOf(a);
        return b.listedAt.localeCompare(a.listedAt);
      });

    return { results: sorted, typeCounts: counts };
  }, [items, search, category, breed, location, maxPrice, verifiedOnly, type, sortBy]);

  const reset = () => {
    setSearch(""); setCategory("all"); setType("all"); setBreed("all"); setLocation("");
    setMaxPrice(""); setVerifiedOnly(false); setSortBy("newest");
  };

  const chips = [{ id: "all", name: "All animals", emoji: "✨" }, ...animalCategories];
  const priceInvalid = maxPrice.trim() !== "" && (Number.isNaN(Number(maxPrice)) || Number(maxPrice) < 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
      <div className="sm:rounded-[2rem] sm:bg-primary-600 sm:text-white sm:p-10 relative overflow-hidden">
        <span aria-hidden className="hidden sm:block absolute right-6 -bottom-6 text-9xl opacity-20">🐾</span>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">Marketplace</h1>
        <p className="hidden sm:block mt-2 text-primary-50 max-w-xl">Buy or adopt a single animal, order a batch, or pre-order upcoming hatches and births, all in one place.</p>

      </div>

      <div className="mt-4 sm:mt-6 flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Animal category">
        {chips.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={category === c.id}
            onClick={() => { setCategory(c.id); setBreed("all"); }}
            className={cn("shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold border transition-colors", category === c.id ? "bg-primary-600 border-primary-600 text-white" : "bg-white border-neutral-200 hover:border-primary-300")}
          >
            <span className="mr-1.5" aria-hidden>{c.emoji}</span>{c.name}
          </button>
        ))}
      </div>

      <div className="mt-3 flex gap-1 overflow-x-auto border-b border-neutral-200 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Listing type">
        {typeTabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={type === t.id}
            onClick={() => setType(t.id)}
            className={cn("shrink-0 -mb-px border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors", type === t.id ? "border-primary-600 text-primary-700" : "border-transparent text-neutral-500 hover:text-neutral-800")}
          >
            {t.label} <span className="hidden sm:inline text-xs font-medium opacity-70">{typeCounts[t.id]}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 sm:mt-6 grid gap-0 lg:gap-6 lg:grid-cols-4">
        <aside className="lg:col-span-1">

          <div className={cn("bg-white rounded-3xl p-6 shadow-soft space-y-5 mt-3 lg:mt-0 lg:sticky lg:top-24", showFilters ? "block" : "hidden lg:block")}>
            <h2 className="hidden lg:flex items-center gap-2 text-lg font-bold"><SlidersHorizontal className="w-5 h-5 text-primary-600" aria-hidden /> Filters</h2>

            <div>
              <label htmlFor="mf-breed" className="block text-sm font-semibold mb-2">Breed</label>
              <select id="mf-breed" value={breed} onChange={(e) => setBreed(e.target.value)} className={field}>
                <option value="all">Any breed</option>
                {breedOptions.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="mf-location" className="block text-sm font-semibold mb-2">Location</label>
              <input id="mf-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, district or region" className={field} />
            </div>

            <div>
              <label htmlFor="mf-price" className="block text-sm font-semibold mb-2">Max price per animal (RWF)</label>
              <input id="mf-price" inputMode="decimal" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any price" aria-invalid={priceInvalid} className={field} />
              {priceInvalid && <p role="alert" className="mt-1 text-sm text-rose-600">Enter a positive number.</p>}
            </div>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} className="w-4 h-4 accent-primary-600" />
              Verified sellers only
            </label>

            <button onClick={reset} className="w-full rounded-full border border-neutral-200 py-2.5 font-semibold hover:bg-neutral-50 transition-colors">Clear filters</button>
          </div>
        </aside>

        <section className="lg:col-span-3" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-4 sm:mb-5 mt-3 lg:mt-0">
            <p className="text-sm text-neutral-600">
              <strong className="text-neutral-900">{results.length}</strong> listing{results.length !== 1 ? "s" : ""}
              {search.trim() && <> for <button type="button" onClick={() => setSearch("")} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-800">“{search.trim()}” <X className="w-3 h-3" aria-hidden /></button></>}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className="lg:hidden inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-sm font-semibold">
                <SlidersHorizontal className="w-4 h-4 text-primary-600" aria-hidden /> Filters
              </button>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort by" className="rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 max-w-[9.5rem] sm:max-w-none">
                <option value="newest">Newest first</option>
                <option value="rating">Top-rated</option>
                <option value="soonest">Soonest available</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </div>
          </div>

          {results.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((i) => (i.kind === "pet" ? <PetCard key={itemKey(i)} pet={i.pet} /> : <FarmListingCard key={itemKey(i)} listing={i.listing} />))}
            </div>
          ) : (
            <div>
              <EmptyState emoji="🔍" title="No listings match your filters" text="Try another category, breed or a higher price limit." />
              <div className="mt-4 text-center"><button onClick={reset} className="text-primary-600 font-semibold hover:underline">Clear filters</button></div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
