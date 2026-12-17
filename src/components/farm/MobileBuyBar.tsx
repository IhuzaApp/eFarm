import { formatMoney } from "@/lib/utils";

/** Phones only: keeps the price and an "order" shortcut in reach, since the order panel is far down a long page. */
export default function MobileBuyBar({ price, unit, targetId, label }: { price: number; unit: string; targetId: string; label: string }) {
  return (
    <div className="lg:hidden fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 rounded-3xl border border-neutral-200/70 bg-white/95 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur px-4 py-2.5">
      <div className="mx-auto flex max-w-xl items-center gap-4">
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block text-lg font-extrabold text-primary-700">{formatMoney(price)}</span>
          <span className="block truncate text-xs text-neutral-500">{unit}</span>
        </p>
        <a href={`#${targetId}`} className="shrink-0 rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white active:bg-primary-700">{label}</a>
      </div>
    </div>
  );
}
