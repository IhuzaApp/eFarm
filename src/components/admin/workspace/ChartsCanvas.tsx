"use client";

import { CircleDollarSign, ClipboardCheck, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { AreaChart, BarList, DonutChart, Sparkline, StackedBars, chartColors } from "@/components/admin/charts";
import { adminListings, adminOrders, gmvByMonth } from "@/data/admin";
import { animalCategories } from "@/data/categories";
import { PLATFORM_FEE_RATE } from "@/data/dashboard";
import { queueKinds, type QueueKind } from "@/lib/adminQueue";
import { categoryOf, marketItems } from "@/lib/market";
import { cn, formatMoney } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";

function StatCard({ label, value, hint, icon: Icon, trend }: { label: string; value: string; hint: string; icon: LucideIcon; trend: number[] }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white/95 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-neutral-500">{label}</p>
        <Icon className="w-4 h-4 text-neutral-400" aria-hidden />
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-2xl font-bold tracking-tight text-neutral-900">{value}</p>
        <Sparkline values={trend} />
      </div>
      <p className="mt-1 text-xs text-neutral-500">{hint}</p>
    </div>
  );
}

function ChartCard({ title, subtitle, children, className }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-neutral-200 bg-white/95 p-5 shadow-sm backdrop-blur", className)}>
      <h2 className="text-sm font-semibold text-neutral-900">{title}</h2>
      {subtitle && <p className="text-xs text-neutral-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const donutPalette = [chartColors.emerald, chartColors.sky, chartColors.amber, chartColors.violet, chartColors.rose, chartColors.orange];

const kindColors: Record<QueueKind, string> = {
  Payment: chartColors.emerald,
  Order: chartColors.sky,
  Animal: chartColors.emerald,
  Account: chartColors.violet,
  "Health record": chartColors.amber,
  Payout: chartColors.orange,
  Dispute: chartColors.rose,
};

const statusGroup = (status: string): "Requested" | "In progress" | "Completed" | "Cancelled" => {
  if (status === "Requested") return "Requested";
  if (status === "Completed" || status === "Delivered") return "Completed";
  if (status === "Cancelled" || status === "Declined") return "Cancelled";
  return "In progress";
};

interface Props {
  /** How many queue items of each kind are still waiting. */
  waiting: Record<QueueKind, number>;
  className?: string;
}

/**
 * The full-page canvas. Charts reflow with the width of this panel (container queries), so they stay
 * readable whether the queue and detail panels are open, minimized or closed.
 */
export default function ChartsCanvas({ waiting, className }: Props) {
  const decisions = useAdminStore((s) => s.decisions);

  const live = adminListings.filter((l) => (decisions[`listing:${l.id}`] ?? l.status) === "Active").length;
  const latest = gmvByMonth[gmvByMonth.length - 1];
  const previous = gmvByMonth[gmvByMonth.length - 2];
  const growth = Math.round(((latest.amount - previous.amount) / previous.amount) * 100);
  const trend = gmvByMonth.map((m) => m.amount);

  const byCategory = animalCategories
    .map((c) => ({ label: c.name, value: marketItems.filter((i) => categoryOf(i) === c.id).length }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const top = byCategory.slice(0, 5);
  const rest = byCategory.slice(5).reduce((n, c) => n + c.value, 0);
  const slices = [...top, ...(rest ? [{ label: "Other", value: rest }] : [])].map((s, i) => ({ ...s, color: donutPalette[i % donutPalette.length] }));

  const groups = ["Requested", "In progress", "Completed", "Cancelled"] as const;
  const groupColors = { Requested: chartColors.sky, "In progress": chartColors.amber, Completed: chartColors.emerald, Cancelled: chartColors.neutral };
  const orderRows = (["Pet", "Farm"] as const).map((kind) => ({
    label: kind === "Pet" ? "Pets" : "Farm animals",
    segments: groups.map((g) => ({
      label: g,
      color: groupColors[g],
      value: adminOrders.filter((o) => o.kind === kind && statusGroup(decisions[`orderq:${o.id}`] ?? o.status) === g).length,
    })),
  }));

  const waitingRows = queueKinds.map((k) => ({ label: k === "Health record" ? "Health records" : `${k}s`, value: waiting[k], color: kindColors[k] }));
  const usd = (n: number) => `$${n >= 1000 ? `${Math.round(n / 100) / 10}k` : n}`;

  return (
    <section
      aria-label="Marketplace charts"
      className={cn("@container min-h-0 overflow-y-auto rounded-2xl border border-neutral-200 p-4 transition-[padding] duration-200", className)}
      style={{ backgroundColor: "#ecefee", backgroundImage: "linear-gradient(#dfe3e2 1px, transparent 1px), linear-gradient(90deg, #dfe3e2 1px, transparent 1px)", backgroundSize: "56px 56px" }}
    >
      <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
        <StatCard label="Registered users" value="3,402" hint="128 joined this month" icon={Users} trend={[2800, 2920, 3010, 3150, 3270, 3402]} />
        <StatCard label="Live listings" value={String(live)} hint="Pets, farm animals and batches" icon={ClipboardCheck} trend={[18, 22, 24, 27, 29, live]} />
        <StatCard label={`Volume (${latest.month})`} value={formatMoney(latest.amount).replace(".00", "")} hint={`${growth >= 0 ? "+" : ""}${growth}% vs ${previous.month}`} icon={TrendingUp} trend={trend} />
        <StatCard label="Platform fees" value={formatMoney(latest.amount * PLATFORM_FEE_RATE).replace(".00", "")} hint={`${PLATFORM_FEE_RATE * 100}% of volume`} icon={CircleDollarSign} trend={trend.map((n) => n * PLATFORM_FEE_RATE)} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 @4xl:grid-cols-5">
        <ChartCard title="Marketplace volume" subtitle="Monthly value of orders (sample data)" className="@4xl:col-span-3">
          <AreaChart data={gmvByMonth.map((m) => ({ label: m.month, value: m.amount }))} format={usd} ariaLabel={`Monthly volume: ${gmvByMonth.map((m) => `${m.month} ${formatMoney(m.amount)}`).join(", ")}`} />
        </ChartCard>
        <ChartCard title="Listings by animal" subtitle="Pets and farm animals together" className="@4xl:col-span-2">
          <DonutChart slices={slices} centerLabel="listings" ariaLabel={`Listings by animal: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
        </ChartCard>
        <ChartCard title="Waiting for review" subtitle="Orders, new animals, accounts and more" className="@4xl:col-span-2">
          <BarList rows={waitingRows} ariaLabel={`Waiting for review: ${waitingRows.map((r) => `${r.value} ${r.label}`).join(", ")}`} />
        </ChartCard>
        <ChartCard title="Orders by status" subtitle="Across the whole marketplace" className="@4xl:col-span-3">
          <StackedBars rows={orderRows} ariaLabel={`Orders by status: ${orderRows.map((r) => `${r.label} ${r.segments.map((s) => `${s.value} ${s.label}`).join(", ")}`).join("; ")}`} />
        </ChartCard>
      </div>
    </section>
  );
}
