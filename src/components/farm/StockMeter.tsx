import { stockTotal } from "@/lib/farm";
import type { StockLevels } from "@/types/farm";

export function StockMeter({ stock, compact = false }: { stock: StockLevels; compact?: boolean }) {
  const total = stockTotal(stock) || 1;
  const pct = (n: number) => `${(n / total) * 100}%`;

  return (
    <div>
      <div
        role="img"
        aria-label={`${stock.available} available, ${stock.reserved} reserved, ${stock.sold} sold`}
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-100"
      >
        <span style={{ width: pct(stock.sold) }} className="bg-neutral-300" />
        <span style={{ width: pct(stock.reserved) }} className="bg-accent-400" />
        <span style={{ width: pct(stock.available) }} className="bg-primary-500" />
      </div>
      {!compact && (
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
          <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-primary-500" /><dt className="sr-only">Available</dt><dd>{stock.available.toLocaleString("en-US")} available</dd></div>
          <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-accent-400" /><dt className="sr-only">Reserved</dt><dd>{stock.reserved.toLocaleString("en-US")} reserved</dd></div>
          <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-neutral-300" /><dt className="sr-only">Sold</dt><dd>{stock.sold.toLocaleString("en-US")} sold</dd></div>
        </dl>
      )}
    </div>
  );
}

export function PreorderMeter({ preordered, expected, compact = false }: { preordered: number; expected: number; compact?: boolean }) {
  const pct = Math.min(100, (preordered / Math.max(expected, 1)) * 100);
  return (
    <div>
      <div role="img" aria-label={`${preordered} of ${expected} expected animals pre-ordered`} className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
        <span style={{ width: `${pct}%` }} className="block h-full bg-accent-400" />
      </div>
      {!compact && (
        <p className="mt-2 text-xs text-neutral-600">
          {preordered.toLocaleString("en-US")} of {expected.toLocaleString("en-US")} expected pre-ordered
        </p>
      )}
    </div>
  );
}
