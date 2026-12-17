import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="text-neutral-600 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("bg-white rounded-3xl p-6 shadow-soft", className)}>
      {title && <h2 className="font-bold text-lg mb-4">{title}</h2>}
      {children}
    </section>
  );
}

export function StatTile({ label, value, tint, icon: Icon, hint }: { label: string; value: string | number; tint: string; icon?: LucideIcon; hint?: string }) {
  return (
    <div className={cn("rounded-3xl p-5", tint)}>
      {Icon && (
        <span className="w-10 h-10 rounded-2xl bg-white/70 flex items-center justify-center mb-3">
          <Icon className="w-5 h-5 text-neutral-800" />
        </span>
      )}
      <p className="text-3xl font-extrabold tracking-tight">{value}</p>
      <p className="text-sm text-neutral-700 mt-1">{label}</p>
      {hint && <p className="text-xs text-neutral-500 mt-0.5">{hint}</p>}
    </div>
  );
}

const statusTints: Record<string, string> = {
  "Up to date": "bg-primary-100 text-primary-700",
  "Due soon": "bg-amber-100 text-amber-700",
  Overdue: "bg-rose-100 text-rose-700",
  Requested: "bg-sky-100 text-sky-700",
  "Waiting for seller": "bg-sky-100 text-sky-700",
  "Reserved, pay now": "bg-amber-100 text-amber-700",
  "Paid, in progress": "bg-primary-100 text-primary-700",
  Expired: "bg-neutral-200 text-neutral-700",
  Approved: "bg-primary-100 text-primary-700",
  "Meeting scheduled": "bg-violet-100 text-violet-700",
  Completed: "bg-neutral-100 text-neutral-700",
  Declined: "bg-rose-100 text-rose-700",
  Cancelled: "bg-neutral-200 text-neutral-700",
  Active: "bg-primary-100 text-primary-700",
  "Pending review": "bg-amber-100 text-amber-700",
  Reserved: "bg-sky-100 text-sky-700",
  Sold: "bg-neutral-100 text-neutral-700",
  Pending: "bg-amber-100 text-amber-700",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={cn("inline-block rounded-full px-3 py-1 text-xs font-semibold", statusTints[status] ?? "bg-neutral-100 text-neutral-700")}>
      {status}
    </span>
  );
}
