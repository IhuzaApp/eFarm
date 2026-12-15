"use client";

import { AlertTriangle, Baby, ClipboardList, PawPrint, ShieldAlert, Syringe, TrendingDown } from "lucide-react";
import { AreaChart, BarList, DonutChart, StackedBars, chartColors } from "@/components/admin/charts";
import { AdminPageHeader, Badge, EmptyRow, KpiCard, Panel, tableClass } from "@/components/admin/ui";
import { formatDate } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import type { HealthOverview } from "@/lib/health";

const palette = [chartColors.emerald, chartColors.sky, chartColors.amber, chartColors.violet, chartColors.orange, chartColors.rose, chartColors.neutral];
const bars = (rows: { label: string; value: number }[]) => rows.map((r, i) => ({ ...r, color: palette[i % palette.length] }));

export default function HealthView({ overview: o }: { overview: HealthOverview }) {
  const born = o.lifecycle.reduce((n, m) => n + m.born, 0);
  const died = o.lifecycle.reduce((n, m) => n + m.died, 0);
  const noVaccines = o.vaccines.given === 0;

  return (
    <>
      <AdminPageHeader title="Health & activity" description="Records, vaccinations, births and deaths across every animal, what the veterinarians are doing, and their bookings. Built from live registry data." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard label="Animals" value={o.totals.animals} hint={`${o.totals.head.toLocaleString("en-US")} head, ${o.totals.batches} batches`} icon={PawPrint} tone="indigo" />
        <KpiCard label="Records" value={o.totals.records.toLocaleString("en-US")} hint={`${o.totals.unverifiedRecords} not yet verified`} icon={ClipboardList} tone="info" />
        <KpiCard label="Vaccinations" value={o.vaccines.given} hint={`${o.vaccines.dueSoon} due within 30 days`} icon={Syringe} tone="success" />
        <KpiCard label="Overdue vaccines" value={o.vaccines.overdue} hint="Latest dose is past its due date" icon={AlertTriangle} tone={o.vaccines.overdue ? "danger" : "neutral"} />
        <KpiCard label="Born, 6 months" value={born.toLocaleString("en-US")} hint="Offspring and hatches" icon={Baby} tone="success" />
        <KpiCard label="Deaths, 6 months" value={died.toLocaleString("en-US")} hint="Young lost and mortality" icon={TrendingDown} tone={died ? "warning" : "neutral"} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Births and deaths" description="By month, last 6 months" className="xl:col-span-2">
          <StackedBars
            ariaLabel={`Births and deaths by month. ${o.lifecycle.map((m) => `${m.month}: ${m.born} born, ${m.died} died`).join("; ")}`}
            rows={o.lifecycle.map((m) => ({
              label: m.month,
              segments: [{ label: "Born", value: m.born, color: chartColors.emerald }, { label: "Died", value: m.died, color: chartColors.rose }],
            }))}
          />
        </Panel>
        <Panel title="Records by type">
          {o.recordsByType.length === 0 ? <p className="text-sm text-slate-500">No records yet.</p> : <BarList ariaLabel="Records by type" rows={bars(o.recordsByType)} />}
        </Panel>
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Vaccinations by month" description="Doses given, last 6 months" className="xl:col-span-2">
          {noVaccines ? <p className="text-sm text-slate-500">No vaccinations recorded yet.</p> : <AreaChart data={o.vaccines.perMonth} ariaLabel="Vaccinations given per month" />}
        </Panel>
        <Panel title="Vaccination records" description="Verified by a vet or not">
          <DonutChart
            centerLabel="doses"
            ariaLabel={`${o.vaccines.verified} verified and ${o.vaccines.unverified} not verified vaccination records`}
            slices={[{ label: "Verified", value: o.vaccines.verified, color: chartColors.emerald }, { label: "Not verified", value: o.vaccines.unverified, color: chartColors.amber }]}
          />
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone={o.vaccines.overdue ? "danger" : "neutral"}>{o.vaccines.overdue} overdue</Badge>
            <Badge tone={o.vaccines.dueSoon ? "warning" : "neutral"}>{o.vaccines.dueSoon} due soon</Badge>
          </div>
        </Panel>
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Most used vaccines">
          {o.vaccines.top.length === 0 ? <p className="text-sm text-slate-500">No vaccines yet.</p> : <BarList ariaLabel="Most used vaccines" rows={bars(o.vaccines.top)} />}
        </Panel>
        <Panel title="Vet bookings" description={`${o.bookings.total} in total`} className="xl:col-span-2">
          {o.bookings.total === 0 ? (
            <p className="text-sm text-slate-500">No vet bookings yet.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <DonutChart centerLabel="bookings" ariaLabel="Vet bookings by status" slices={o.bookings.byStatus.map((s, i) => ({ ...s, color: palette[i % palette.length] }))} />
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Held until the visit is done</dt><dd className="font-semibold text-slate-900">{formatMoney(o.bookings.held)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Released to vets</dt><dd className="font-semibold text-slate-900">{formatMoney(o.bookings.released)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Urgent, waiting for a vet</dt><dd><Badge tone={o.bookings.urgentWaiting ? "danger" : "neutral"}>{o.bookings.urgentWaiting}</Badge></dd></div>
              </dl>
            </div>
          )}
        </Panel>
      </div>

      <Panel flush title="Veterinarian activity" description="Records entered, files opened and visits, per vet" className="mb-6">
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Veterinarian</th>
                <th className={tableClass.th}>Status</th>
                <th className={`${tableClass.th} text-right`}>Records entered</th>
                <th className={`${tableClass.th} text-right`}>Files opened</th>
                <th className={`${tableClass.th} text-right`}>Open visits</th>
                <th className={`${tableClass.th} text-right`}>Visits done</th>
                <th className={`${tableClass.th} text-right`}>Earned (net)</th>
              </tr>
            </thead>
            <tbody>
              {o.vets.length === 0 && <EmptyRow colSpan={7}>No veterinarians yet.</EmptyRow>}
              {o.vets.map((v) => (
                <tr key={v.id} className={tableClass.row}>
                  <td className={tableClass.td}><p className="font-semibold text-slate-900">{v.name}</p><p className="text-xs text-slate-500">{v.clinic ?? "No clinic"}</p></td>
                  <td className={tableClass.td}><Badge tone={v.status === "active" ? "success" : v.status === "pending" ? "warning" : "danger"}>{v.status}</Badge></td>
                  <td className={`${tableClass.td} text-right tabular-nums`}>{v.records}</td>
                  <td className={`${tableClass.td} text-right tabular-nums`}>{v.lookups}</td>
                  <td className={`${tableClass.td} text-right tabular-nums`}>{v.bookingsOpen}</td>
                  <td className={`${tableClass.td} text-right tabular-nums`}>{v.bookingsDone}</td>
                  <td className={`${tableClass.td} text-right tabular-nums`}>{formatMoney(v.earned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel flush title="Animals flagged as dangerous" description="Flagged by a vet, with the last vaccination on record">
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Animal</th>
                <th className={tableClass.th}>Owner</th>
                <th className={tableClass.th}>Why</th>
                <th className={tableClass.th}>Flagged</th>
                <th className={tableClass.th}>Last vaccination</th>
              </tr>
            </thead>
            <tbody>
              {o.flagged.length === 0 && <EmptyRow colSpan={5}>No animal is flagged as dangerous.</EmptyRow>}
              {o.flagged.map((a) => (
                <tr key={a.id} className={tableClass.row}>
                  <td className={tableClass.td}>
                    <p className="flex items-center gap-2 font-semibold text-slate-900"><ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden />{a.name}</p>
                    <p className="font-mono text-xs text-slate-500">{a.id}</p>
                  </td>
                  <td className={tableClass.td}>{a.owner}</td>
                  <td className={`${tableClass.td} max-w-xs`}>{a.note ?? "No note"}</td>
                  <td className={`${tableClass.td} whitespace-nowrap`}>{a.by ?? "A vet"}{a.on && <span className="block text-xs text-slate-500">{formatDate(a.on)}</span>}</td>
                  <td className={`${tableClass.td} whitespace-nowrap`}>{a.lastVaccine ? <>{a.lastVaccine}<span className="block text-xs text-slate-500">{a.lastVaccineOn && formatDate(a.lastVaccineOn)}</span></> : <Badge tone="warning">None on record</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
