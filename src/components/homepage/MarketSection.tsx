import Link from "next/link";
import FarmListingCard from "@/components/farm/FarmListingCard";
import PetCard from "@/components/marketplace/PetCard";
import { itemKey, type MarketItem } from "@/lib/market";

interface Props {
  title: string;
  subtitle?: string;
  href: string;
  items: MarketItem[];
}

/** A row of listings. Pets and farm animals appear side by side in the same grid. */
export default function MarketSection({ title, subtitle, href, items }: Props) {
  if (items.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-12">
      <div className="flex items-end justify-between gap-4 mb-4 sm:mb-6">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold">{title}</h2>
          {subtitle && <p className="hidden sm:block text-neutral-600 mt-0.5 text-sm sm:text-base">{subtitle}</p>}
        </div>
        <Link href={href} className="shrink-0 rounded-full bg-primary-50 text-primary-700 px-4 py-2 text-sm font-semibold hover:bg-primary-100 transition-colors">See all →</Link>
      </div>
      <div className="grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.slice(0, 4).map((i) => (i.kind === "pet" ? <PetCard key={itemKey(i)} pet={i.pet} /> : <FarmListingCard key={itemKey(i)} listing={i.listing} />))}
      </div>
    </section>
  );
}
