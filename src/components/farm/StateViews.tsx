import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export function EmptyState({ emoji = "🌾", title, text, action }: { emoji?: string; title: string; text?: string; action?: { href: string; label: string } }) {
  return (
    <div className="text-center py-14 px-4 bg-white rounded-3xl shadow-soft">
      <p className="text-5xl" aria-hidden>{emoji}</p>
      <p className="mt-3 text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 text-neutral-600">{text}</p>}
      {action && (
        <Link href={action.href} className="mt-5 inline-block rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", text = "We couldn't load this page. Please try again.", onRetry }: { title?: string; text?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="text-center py-14 px-4 bg-white rounded-3xl shadow-soft">
      <span className="mx-auto w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center"><AlertTriangle className="w-7 h-7" aria-hidden /></span>
      <p className="mt-3 text-lg font-semibold">{title}</p>
      <p className="mt-1 text-neutral-600">{text}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors">
          <RefreshCw className="w-4 h-4" aria-hidden /> Try again
        </button>
      )}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading listings">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="bg-white rounded-3xl p-3 shadow-soft animate-pulse">
          <div className="aspect-[4/3] rounded-2xl bg-neutral-100" />
          <div className="p-3 space-y-3">
            <div className="h-5 w-3/4 rounded-full bg-neutral-100" />
            <div className="h-4 w-1/2 rounded-full bg-neutral-100" />
            <div className="h-2.5 w-full rounded-full bg-neutral-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
