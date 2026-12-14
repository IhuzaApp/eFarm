import { useId } from "react";

/** Small, dependency-free SVG charts. Each one exposes a text summary to assistive technology. */

export const chartColors = {
  emerald: "#10b981",
  sky: "#38bdf8",
  amber: "#f59e0b",
  orange: "#fb923c",
  violet: "#a78bfa",
  rose: "#fb7185",
  neutral: "#a3a3a3",
};

const NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Rounds a maximum up to a tidy axis value, for example 31,800 becomes 40,000. */
const niceMax = (value: number): number => {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const step = NICE.find((n) => n * pow >= value) ?? 10;
  return step * pow;
};

interface Point {
  label: string;
  value: number;
}

export function AreaChart({
  data,
  color = chartColors.emerald,
  format = (n: number) => String(n),
  ariaLabel,
}: {
  data: Point[];
  color?: string;
  format?: (n: number) => string;
  ariaLabel: string;
}) {
  const gradientId = `area-${useId().replace(/:/g, "")}`;
  const W = 640;
  const H = 240;
  const pad = { l: 48, r: 20, t: 20, b: 30 };
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length === 1 ? innerW / 2 : (i * innerW) / (data.length - 1));
  const y = (v: number) => pad.t + innerH * (1 - v / max);

  const line = data
    .map((d, i) => {
      if (i === 0) return `M ${x(0)} ${y(d.value)}`;
      const mid = (x(i - 1) + x(i)) / 2;
      return `C ${mid} ${y(data[i - 1].value)}, ${mid} ${y(d.value)}, ${x(i)} ${y(d.value)}`;
    })
    .join(" ");
  const area = `${line} L ${x(data.length - 1)} ${pad.t + innerH} L ${x(0)} ${pad.t + innerH} Z`;
  const last = data[data.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="w-full h-auto">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(max * t)} y2={y(max * t)} stroke="#e5e5e5" strokeDasharray={t === 0 ? undefined : "3 4"} />
          <text x={pad.l - 8} y={y(max * t) + 4} textAnchor="end" fontSize="11" fill="#737373">{format(max * t)}</text>
        </g>
      ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={d.label}>
          <circle cx={x(i)} cy={y(d.value)} r={i === data.length - 1 ? 5 : 3} fill="#fff" stroke={color} strokeWidth="2" />
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#737373">{d.label}</text>
        </g>
      ))}
      <g>
        <rect x={x(data.length - 1) - 30} y={y(last.value) - 30} width="60" height="20" rx="6" fill="#171717" />
        <text x={x(data.length - 1)} y={y(last.value) - 16} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff">{format(last.value)}</text>
      </g>
    </svg>
  );
}

interface Slice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({ slices, centerLabel, ariaLabel }: { slices: Slice[]; centerLabel: string; ariaLabel: string }) {
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const r = 60;
  const circumference = 2 * Math.PI * r;

  const arcs = slices.reduce<{ slice: Slice; length: number; offset: number }[]>((acc, slice) => {
    const used = acc.reduce((n, a) => n + a.length, 0);
    return [...acc, { slice, length: (slice.value / total) * circumference, offset: used }];
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 160 160" role="img" aria-label={ariaLabel} className="w-40 h-40 shrink-0">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#f5f5f5" strokeWidth="22" />
        <g transform="rotate(-90 80 80)">
          {arcs.map(({ slice, length, offset }) => (
            <circle key={slice.label} cx="80" cy="80" r={r} fill="none" stroke={slice.color} strokeWidth="22" strokeDasharray={`${Math.max(length - 2, 0)} ${circumference - Math.max(length - 2, 0)}`} strokeDashoffset={-offset} />
          ))}
        </g>
        <text x="80" y="78" textAnchor="middle" fontSize="26" fontWeight="700" fill="#171717">{total}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="10" fill="#737373">{centerLabel}</text>
      </svg>
      <ul className="min-w-40 flex-1 space-y-2 text-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="flex-1 text-neutral-700">{s.label}</span>
            <span className="font-semibold text-neutral-900">{s.value}</span>
            <span className="w-10 text-right text-xs text-neutral-400">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface StackRow {
  label: string;
  segments: { label: string; value: number; color: string }[];
}

export function StackedBars({ rows, ariaLabel }: { rows: StackRow[]; ariaLabel: string }) {
  const max = Math.max(...rows.map((r) => r.segments.reduce((n, s) => n + s.value, 0)), 1);
  const legend = rows[0]?.segments ?? [];

  return (
    <div role="img" aria-label={ariaLabel}>
      <ul className="space-y-4">
        {rows.map((row) => {
          const total = row.segments.reduce((n, s) => n + s.value, 0);
          return (
            <li key={row.label}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-neutral-700">{row.label}</span>
                <span className="text-neutral-500">{total}</span>
              </div>
              <div className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-neutral-100" style={{ width: `${(total / max) * 100}%`, minWidth: total ? "2.5rem" : undefined }}>
                {row.segments.map((s) => (
                  <span key={s.label} title={`${s.label}: ${s.value}`} style={{ width: `${total ? (s.value / total) * 100 : 0}%`, backgroundColor: s.color }} />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
        {legend.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />{s.label}</li>
        ))}
      </ul>
    </div>
  );
}

interface BarRow {
  label: string;
  value: number;
  color: string;
}

/** Horizontal bars sharing one scale, for comparing a handful of counts. */
export function BarList({ rows, ariaLabel }: { rows: BarRow[]; ariaLabel: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul role="img" aria-label={ariaLabel} className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-neutral-700">{r.label}</span>
            <span className="font-semibold text-neutral-900">{r.value}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-neutral-100">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, backgroundColor: r.color, minWidth: r.value ? "0.5rem" : undefined }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Sparkline({ values, color = chartColors.emerald }: { values: number[]; color?: string }) {
  const W = 96;
  const H = 28;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i * W) / Math.max(values.length - 1, 1)},${H - 3 - ((v - min) / span) * (H - 6)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className="w-24 h-7">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
