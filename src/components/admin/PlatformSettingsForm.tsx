"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { saveSettingsAction } from "@/app/actions/settings";
import AdminModal from "@/components/admin/AdminModal";
import { Panel } from "@/components/admin/ui";
import { defaultSettings, settingsSchema, type PlatformSettings } from "@/lib/settings";

const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";

type NumericKey = Exclude<keyof PlatformSettings, "depositOptions">;

interface Field {
  key: NumericKey;
  label: string;
  unit: "%" | "RWF" | "hours" | "days";
  hint?: string;
  step?: string;
}

const sections: { title: string; description: string; fields: Field[] }[] = [
  {
    title: "Fees eFarm keeps",
    description: "Taken when a payment is released, and from the buyer on top of what they pay.",
    fields: [
      { key: "sellerFeePct", label: "Seller fee", unit: "%", hint: "Of the released deposit. It also covers the gateway's collection cost." },
      { key: "vetFeePct", label: "Vet fee", unit: "%", hint: "Of the released booking deposit." },
      { key: "buyerOrderFeePct", label: "Buyer service fee on an order", unit: "%", hint: "Charged on top of the deposit.", step: "0.01" },
      { key: "vetBookingBuyerFee", label: "Customer service fee on a vet booking", unit: "RWF", hint: "A fixed amount instead of a percentage." },
    ],
  },
  {
    title: "Fines when a buyer or customer cancels",
    description: "The share of the deposit eFarm keeps. The rest is refunded. People are told before they confirm.",
    fields: [
      { key: "orderCancelPct", label: "Cancelling a paid order", unit: "%" },
      { key: "preorderCancelPct", label: "Cancelling a pre-order", unit: "%" },
      { key: "bookingCancelPct", label: "Cancelling a vet booking", unit: "%" },
    ],
  },
  {
    title: "Vet bookings",
    description: "How far ahead a visit must be booked, and when it can no longer be cancelled.",
    fields: [
      { key: "bookingMinLeadHours", label: "Earliest a visit can start from now", unit: "hours" },
      { key: "bookingCancelLockHours", label: "Cannot cancel when the visit is this close", unit: "hours" },
      { key: "bookingSameDayLockHours", label: "The same, when it was booked for the same day", unit: "hours" },
    ],
  },
  {
    title: "Pre-orders",
    description: "A pre-order is for animals that are not ready yet. How close to ready it can still be cancelled.",
    fields: [
      { key: "preorderLongLeadDays", label: "A pre-order is long when it is made this far ahead or more", unit: "days" },
      { key: "preorderLongLockDays", label: "Cannot cancel a long pre-order when this many days or fewer are left", unit: "days" },
      { key: "preorderShortLockDays", label: "Cannot cancel a short pre-order when this many days or fewer are left", unit: "days" },
    ],
  },
  {
    title: "Order reservations",
    description: "After a seller reserves an animal, the buyer has this long to pay. An unpaid reservation is released so the animal can go to someone else.",
    fields: [
      { key: "reservationPayHours", label: "Time the buyer has to pay a reservation", unit: "hours", hint: "0 means no limit." },
    ],
  },
  {
    title: "Payouts",
    description: "What the gateway charges to send money out. It is passed on to the seller or vet, who sees it before asking.",
    fields: [
      { key: "payoutMin", label: "Smallest payout", unit: "RWF" },
      { key: "payoutAutoBelow", label: "Sent automatically below", unit: "RWF", hint: "A mobile money payout smaller than this is sent by eFarm as soon as it is asked for. From this amount up, an admin reviews it first. A bank account is always paid by hand." },
      { key: "payoutPlatformMax", label: "Most eFarm sends in one payout", unit: "RWF", hint: "Above this, the payout is made by hand outside eFarm (bank or phone) and marked as sent here." },
      { key: "azampayPayoutFlat", label: "AzamPay payout: fixed part", unit: "RWF" },
      { key: "azampayPayoutPct", label: "AzamPay payout: share of the amount", unit: "%", step: "0.01" },
      { key: "pawapayMtnPayoutFlat", label: "PawaPay MTN payout: fixed part", unit: "RWF" },
      { key: "pawapayMtnPayoutPct", label: "PawaPay MTN payout: share of the amount", unit: "%", step: "0.01" },
      { key: "pawapayAirtelPayoutFlat", label: "PawaPay Airtel payout: fixed part", unit: "RWF" },
      { key: "pawapayAirtelPayoutPct", label: "PawaPay Airtel payout: share of the amount", unit: "%", step: "0.01" },
    ],
  },
  {
    title: "What the gateways charge to collect a payment",
    description: "A share of what is collected. It is taken out of eFarm's seller and vet fee, and shown in Finance.",
    fields: [
      { key: "azampayMtnCollectPct", label: "AzamPay, MTN", unit: "%", step: "0.01" },
      { key: "azampayCardCollectPct", label: "AzamPay, card", unit: "%", step: "0.01" },
      { key: "pawapayMtnCollectPct", label: "PawaPay, MTN", unit: "%", step: "0.01" },
      { key: "pawapayAirtelCollectPct", label: "PawaPay, Airtel", unit: "%", step: "0.01" },
    ],
  },
];

/** Every fee, percentage and time limit, saved in the database and used by every payment, booking and order. Saving asks for the admin's password. */
export default function PlatformSettingsForm({ initial }: { initial: PlatformSettings }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<NumericKey, string>>(() => {
    const out = {} as Record<NumericKey, string>;
    for (const f of sections.flatMap((s) => s.fields)) out[f.key] = String(initial[f.key]);
    return out;
  });
  const [deposits, setDeposits] = useState(initial.depositOptions.join(", "));
  const [error, setError] = useState<string | undefined>();
  const [saved, setSaved] = useState(false);
  const [askPassword, setAskPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, startTransition] = useTransition();

  const build = (): PlatformSettings => ({
    ...defaultSettings,
    ...(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim() === "" ? Number.NaN : Number(v)])) as Record<NumericKey, number>),
    depositOptions: deposits.split(/[,\s]+/).filter(Boolean).map(Number),
  });

  const review = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const checked = settingsSchema.safeParse(build());
    if (!checked.success) {
      const issue = checked.error.issues[0];
      const label = sections.flatMap((s) => s.fields).find((f) => f.key === issue.path[0])?.label ?? (issue.path[0] === "depositOptions" ? "Amounts a buyer can pay now" : "A value");
      return setError(`${label}: ${issue.message}`);
    }
    setError(undefined);
    setPassword("");
    setAskPassword(true);
  };

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveSettingsAction(build(), password);
      if (result === "wrong-password") return setError("That password is not right.");
      if (result === "locked") return setError("Too many wrong passwords. Try again later.");
      if (typeof result === "object" && !result.ok) {
        setAskPassword(false);
        return setError(result.error);
      }
      if (typeof result === "string" && result !== "done") {
        setAskPassword(false);
        return setError("The settings could not be saved.");
      }
      setAskPassword(false);
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <>
      <form onSubmit={review} noValidate className="grid gap-6 xl:grid-cols-2">
        {sections.map((section) => (
          <Panel key={section.title} title={section.title}>
            <p className="-mt-1 mb-4 text-sm text-slate-500">{section.description}</p>
            <div className="space-y-4">
              {section.fields.map((f) => (
                <div key={f.key}>
                  <label htmlFor={f.key} className="mb-1 block text-sm font-medium text-slate-700">{f.label} <span className="text-slate-400">({f.unit})</span></label>
                  <input id={f.key} type="number" inputMode="decimal" step={f.step ?? "1"} className={input} value={values[f.key]} onChange={(e) => { setValues((v) => ({ ...v, [f.key]: e.target.value })); setSaved(false); }} />
                  {f.hint && <p className="mt-1 text-xs text-slate-500">{f.hint}</p>}
                </div>
              ))}
              {section.title === "Fees eFarm keeps" && (
                <div>
                  <label htmlFor="depositOptions" className="mb-1 block text-sm font-medium text-slate-700">Amounts a buyer can pay now <span className="text-slate-400">(% of the price, separated by commas)</span></label>
                  <input id="depositOptions" className={input} value={deposits} onChange={(e) => { setDeposits(e.target.value); setSaved(false); }} />
                  <p className="mt-1 text-xs text-slate-500">For example 30, 50, 100. Paying in full (100) must always be there.</p>
                </div>
              )}
            </div>
          </Panel>
        ))}

        <div className="xl:col-span-2 flex flex-wrap items-center gap-4">
          <button type="submit" className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700">Save settings</button>
          {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          {saved && <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700"><Check className="h-4 w-4" aria-hidden /> Saved. These rules apply from now on, and the change is in the audit log.</p>}
        </div>
      </form>

      <AdminModal open={askPassword} onClose={() => !pending && setAskPassword(false)} title="Save these fees and rules?" description="They decide how money moves. Enter your password to confirm." size="sm">
        <form onSubmit={confirm} className="space-y-4">
          <div>
            <label htmlFor="settings-password" className="mb-1 block text-sm font-medium text-slate-700">Your password</label>
            <input id="settings-password" type="password" autoComplete="current-password" data-autofocus className={input} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAskPassword(false)} disabled={pending} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={pending || password === ""} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </AdminModal>
    </>
  );
}
