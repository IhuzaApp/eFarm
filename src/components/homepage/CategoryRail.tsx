import Link from "next/link";
import { categories } from "@/data/mockPets";

const tints = ["bg-primary-100", "bg-accent-100", "bg-sky-100", "bg-amber-100", "bg-rose-100", "bg-violet-100", "bg-lime-100", "bg-orange-100"];

export interface CategoryRailItem {
  id: string;
  name: string;
  emoji: string;
  count: number;
}

interface CategoryRailProps {
  title?: string;
  items?: readonly CategoryRailItem[];
  /** Page the category links to, e.g. "/marketplace" or "/farm". */
  basePath?: string;
}

export default function CategoryRail({ title = "Shop by animal", items = categories, basePath = "/marketplace" }: CategoryRailProps) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
      <h2 className="text-2xl font-bold">{title}</h2>
      <ul className="mt-5 flex gap-4 overflow-x-auto pb-2 -mx-1 px-1 snap-x">
        {items.map((c, i) => (
          <li key={c.id} className="snap-start shrink-0">
            <Link href={`${basePath}?category=${c.id}`} className="group flex flex-col items-center gap-2 w-28">
              <span className={`w-24 h-24 rounded-[1.75rem] ${tints[i % tints.length]} flex items-center justify-center text-5xl group-hover:scale-105 group-hover:shadow-soft transition-all`}>
                {c.emoji}
              </span>
              <span className="font-semibold text-sm text-center">{c.name}</span>
              <span className="text-xs text-neutral-500 -mt-1.5">{c.count === 0 ? "No listings yet" : `${c.count} listing${c.count === 1 ? "" : "s"}`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
