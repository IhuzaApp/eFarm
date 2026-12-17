"use client";

import { CircleDollarSign, ClipboardCheck, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { AreaChart, BarList, DonutChart, Sparkline, StackedBars, chartColors } from "@/components/admin/charts";
import { queueKinds, type QueueKind } from "@/lib/adminQueue";
import { cn, formatMoney, formatMoneyShort } from "@/lib/utils";
import type { AdminStats } from "@/types/adminData";

function StatCard({ label, value, hint, icon: Icon, trend }: { label: string; value: string; hint: string; icon: LucideIcon; trend?: number[] }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white/95 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-neutral-500">{label}</p>
        <Icon className="w-4 h-4 text-neutral-400" aria-hidden />
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-2xl font-bold tracking-tight text-neutral-900">{value}</p>
        {trend && trend.length > 1 && <Sparkline values={trend} />}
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
  Animal: chartColors.emerald,
  Account: chartColors.violet,
  "Health record": chartColors.amber,
  Payout: chartColors.orange,
};

const groups = ["Requested", "In progress", "Completed", "Cancelled"] as const;
const groupColors = { Requested: chartColors.sky, "In progress": chartColors.amber, Completed: chartColors.emerald, Cancelled: chartColors.neutral };

interface Props {
  /** How many queue items of each kind are still waiting. */
  waiting: Record<QueueKind, number>;
  stats: AdminStats;
  className?: string;
}

/**
 * The full-page canvas. Charts reflow with the width of this panel (container queries), so they stay
 * readable whether the queue and detail panels are open, minimized or closed. Every number comes from the database.
 */
export default function ChartsCanvas({ waiting, stats, className }: Props) {
  const months = stats.months;
  const latest = months[months.length - 1] ?? { label: "", amount: 0 };
  const previous = months[months.length - 2];
  const growth = previous && previous.amount > 0 ? Math.round(((latest.amount - previous.amount) / previous.amount) * 100) : undefined;
  const trend = months.map((m) => m.amount);
  const feeRate = stats.sellerFeePct / 100;

  const byCategory = [...stats.categories].sort((a, b) => b.value - a.value);
  const top = byCategory.slice(0, 5);
  const rest = byCategory.slice(5).reduce((n, c) => n + c.value, 0);
  const slices = [...top, ...(rest ? [{ label: "Other", value: rest }] : [])].map((s, i) => ({ ...s, color: donutPalette[i % donutPalette.length] }));

  const orderRows = (["pets", "farm"] as const).map((kind) => ({
    label: kind === "pets" ? "Pets" : "Farm animals",
    segments: groups.map((g) => ({ label: g, color: groupColors[g], value: stats.orders[kind][g] })),
  }));

  const waitingRows = queueKinds.map((k) => ({ label: k === "Health record" ? "Health records" : `${k}s`, value: waiting[k], color: kindColors[k] }));
  const money = formatMoneyShort;

  return (
    <section
      aria-label="Marketplace charts"
      className={cn("@container min-h-0 overflow-y-auto rounded-2xl border border-neutral-200 p-4 transition-[padding] duration-200", className)}
      style={{ backgroundColor: "#ecefee", backgroundImage: "linear-gradient(#dfe3e2 1px, transparent 1px), linear-gradient(90deg, #dfe3e2 1px, transparent 1px)", backgroundSize: "56px 56px" }}
    >
      <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
        <StatCard label="Registered users" value={stats.users.toLocaleString("en-US")} hint={`${stats.joinedThisMonth.toLocaleString("en-US")} joined this month`} icon={Users} />
        <StatCard label="Live listings" value={String(stats.liveListings)} hint="Pets, farm animals and batches" icon={ClipboardCheck} />
        <StatCard label={`Volume (${latest.label})`} value={formatMoney(latest.amount)} hint={growth === undefined ? "Orders placed this month" : `${growth >= 0 ? "+" : ""}${growth}% vs ${previous.label}`} icon={TrendingUp} trend={trend} />
        <StatCard label="Platform fees" value={formatMoney(Math.round(latest.amount * feeRate))} hint={`${stats.sellerFeePct}% of this month's volume`} icon={CircleDollarSign} trend={trend.map((n) => n * feeRate)} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 @4xl:grid-cols-5">
        <ChartCard title="Marketplace volume" subtitle="Monthly value of orders, last six months" className="@4xl:col-span-3">
          <AreaChart data={months.map((m) => ({ label: m.label, value: m.amount }))} format={money} ariaLabel={`Monthly volume: ${months.map((m) => `${m.label} ${formatMoney(m.amount)}`).join(", ")}`} />
        </ChartCard>
        <ChartCard title="Listings by animal" subtitle="Pets and farm animals together" className="@4xl:col-span-2">
          {slices.length === 0 ? <p className="py-8 text-center text-sm text-neutral-500">No live listings yet.</p> : <DonutChart slices={slices} centerLabel="listings" ariaLabel={`Listings by animal: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />}
        </ChartCard>
        <ChartCard title="Waiting for review" subtitle="Orders, new animals, accounts and more" className="@4xl:col-span-2">
          <BarList rows={waitingRows} ariaLabel={`Waiting for review: ${waitingRows.map((r) => `${r.value} ${r.label}`).join(", ")}`} />
        </ChartCard>
        <ChartCard title="Orders by status" subtitle="Last six months" className="@4xl:col-span-3">
          <StackedBars rows={orderRows} ariaLabel={`Orders by status: ${orderRows.map((r) => `${r.label} ${r.segments.map((s) => `${s.value} ${s.label}`).join(", ")}`).join("; ")}`} />
        </ChartCard>
      </div>
    </section>
  );
}