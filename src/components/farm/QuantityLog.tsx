"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { formatDate, isFutureDate, withBalances } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { QuantityChange, QuantityChangeReason } from "@/types/farm";

const reasons: { reason: QuantityChangeReason; sign: 1 | -1 }[] = [
  { reason: "Born / hatched", sign: 1 },
  { reason: "Purchased", sign: 1 },
  { reason: "Sold", sign: -1 },
  { reason: "Mortality", sign: -1 },
  { reason: "Transferred out", sign: -1 },
];

const input = "w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

/** Running record of quantity changes for a batch. New entries are kept in this view only (demo). */
export default function QuantityLog({ initial }: { initial: QuantityChange[] }) {
  const [entries, setEntries] = useState(initial);
  const [reason, setReason] = useState<QuantityChangeReason>("Mortality");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  const rows = withBalances(entries);
  const balance = rows.length ? rows[rows.length - 1].balance : 0;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    setAdded(false);
    const n = amount.trim() === "" ? NaN : Number(amount);
    const sign = reasons.find((r) => r.reason === reason)?.sign ?? 1;
    if (!Number.isInteger(n) || n < 1) return setError("Enter a whole number of animals, at least 1");
    if (!date) return setError("Choose the date of the change");
    if (isFutureDate(date)) return setError("The date can't be in the future");
    if (balance + sign * n < 0) return setError(`Only ${balance.toLocaleString("en-US")} animals are recorded here`);
    setError("");
    setEntries((prev) =>
      [...prev, { id: `local-${prev.length}-${date}`, date, change: sign * n, reason, note: note.trim() || undefined }].sort((a, b) => a.date.localeCompare(b.date)),
    );
    setAmount(""); setNote("");
    setAdded(true);
  };

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-neutral-500">
              <th className="pb-2 pr-4 font-medium">Date</th>
              <th className="pb-2 pr-4 font-medium">Reason</th>
              <th className="pb-2 pr-4 font-medium text-right">Change</th>
              <th className="pb-2 pr-4 font-medium text-right">Balance</th>
              <th className="pb-2 font-medium">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="py-3 pr-4 whitespace-nowrap">{formatDate(r.date)}</td>
                <td className="py-3 pr-4">{r.reason}</td>
                <td className={cn("py-3 pr-4 text-right font-semibold", r.change >= 0 ? "text-primary-700" : "text-rose-600")}>{r.change > 0 ? "+" : ""}{r.change.toLocaleString("en-US")}</td>
                <td className="py-3 pr-4 text-right font-semibold">{r.balance.toLocaleString("en-US")}</td>
                <td className="py-3 text-neutral-600">{r.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={add} noValidate className="mt-6 rounded-2xl border border-neutral-200 p-4">
        <p className="text-sm font-semibold mb-3">Record a change</p>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-neutral-600">Reason
            <select value={reason} onChange={(e) => setReason(e.target.value as QuantityChangeReason)} className={`${input} mt-1`}>
              {reasons.map((r) => <option key={r.reason} value={r.reason}>{r.reason}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-neutral-600">Animals<input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className={`${input} mt-1`} /></label>
          <label className="text-xs font-semibold text-neutral-600">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} /></label>
          <label className="text-xs font-semibold text-neutral-600">Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} className={`${input} mt-1`} /></label>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-primary-50 text-primary-700 px-4 py-2 text-sm font-semibold hover:bg-primary-100 transition-colors"><Plus className="w-4 h-4" aria-hidden /> Add entry</button>
          {added && <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary-700"><Check className="w-4 h-4" aria-hidden /> Added in this view (demo only, not saved)</p>}
        </div>
      </form>
    </div>
  );
}
