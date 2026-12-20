"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote } from "lucide-react";
import { requestPayoutAction } from "@/app/actions/payments";
import AdminModal from "@/components/admin/AdminModal";
import { Card, StatusPill } from "@/components/dashboard/ui";
import Link from "next/link";
import { formatDate } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import { feeOf, payoutNet, type FeeRule } from "@/lib/settings";

interface RecentPayout {
  id: string;
  amount: number;
  fee?: number;
  status: "pending" | "approved" | "processing" | "paid" | "rejected";
  requestedAt: string;
  account?: string;
  method?: "mobile_money" | "bank";
  failure?: string;
}

const statusLabel: Record<RecentPayout["status"], string> = {
  pending: "Waiting for approval",
  approved: "Approved, waiting to be sent",
  processing: "Being sent",
  paid: "Paid",
  rejected: "Declined",
};
const pill: Record<RecentPayout["status"], string> = { pending: "Pending", approved: "Approved", processing: "Requested", paid: "Completed", rejected: "Declined" };

const mask = (p: RecentPayout) => (p.method === "bank" ? (p.account ?? "Bank transfer") : p.account ? `Mobile money ••••${p.account.slice(-4)}` : "");

/** A button for asking to be paid out to the saved payout details, and the form that confirms the amount. */
export default function PayoutRequest({ requestable, fees, minAmount, autoBelow, saved, settingsHref, className }: {
  requestable: number;
  fees: { mtn: FeeRule; airtel: FeeRule };
  minAmount: number;
  autoBelow: number;
  saved?: { method: "mobile_money" | "bank"; label: string; network?: "mtn" | "airtel" };
  settingsHref: string;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.floor(requestable)));
  const [errors, setErrors] = useState<{ amount?: string; form?: string }>({});
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const button = className ?? "inline-flex items-center gap-2 rounded-full bg-accent-500 px-6 py-2.5 text-sm font-semibold hover:bg-accent-600 disabled:opacity-60";

  if (!saved) {
    return <Link href={settingsHref} className={button}><Banknote className="h-4 w-4" aria-hidden /> Add payout details to withdraw</Link>;
  }

  // A bank transfer is sent by hand by the eFarm team, so no gateway fee is taken.
  const fee = saved.method === "bank" ? 0 : feeOf(fees[saved.network ?? "mtn"], Number(amount) || 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isInteger(value) || value < minAmount) return setErrors({ amount: `The smallest payout is ${formatMoney(minAmount).replace("RWF ", "")}.` });
    if (value > requestable) return setErrors({ amount: `You can ask for up to ${formatMoney(requestable)}.` });
    setErrors({});
    startTransition(async () => {
      const result = await requestPayoutAction({ amount: value });
      if (result.ok) {
        setDone(true);
        router.refresh();
      } else setErrors(result.field === "amount" ? { amount: result.error } : { form: result.error });
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setDone(false); setErrors({}); setAmount(String(Math.floor(requestable))); setOpen(true); }}
        disabled={requestable < minAmount}
        className={button}
      >
        <Banknote className="h-4 w-4" aria-hidden /> Withdraw
      </button>

      <AdminModal open={open} onClose={() => !pending && setOpen(false)} title="Withdraw" description={`You can ask for up to ${formatMoney(requestable)}`} size="sm">
        {done ? (
          <div role="status" className="space-y-4">
            <p className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">Your request was received. {saved.method === "mobile_money" ? "A small payout is sent right away. A larger one is checked by the eFarm team first." : "The eFarm team will make the transfer."} The money goes to {saved.label} and leaves your wallet once it is confirmed. We email you at each step.</p>
            <button type="button" onClick={() => setOpen(false)} className="w-full rounded-full bg-primary-600 py-3 font-semibold text-white hover:bg-primary-700">Done</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <label htmlFor="payout-amount" className="mb-1.5 block text-sm font-semibold">Amount (RWF)</label>
              <input id="payout-amount" type="number" inputMode="numeric" min={minAmount} max={Math.floor(requestable)} step={1} data-autofocus value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!!errors.amount} className="w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              {errors.amount && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.amount}</p>}
            </div>
            <p className="rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
              Paid to <strong>{saved.label}</strong>. <Link href={settingsHref} className="font-semibold text-primary-700 underline">Change</Link>
            </p>
            {errors.form && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{errors.form}</p>}
            <dl className="space-y-1 rounded-2xl bg-neutral-50 px-4 py-3 text-sm">
              <div className="flex justify-between"><dt className="text-neutral-600">Taken from your wallet</dt><dd>{formatMoney(Number(amount) || 0)}</dd></div>
              <div className="flex justify-between"><dt className="text-neutral-600">{saved.method === "bank" ? "eFarm payout fee" : `Payout fee (${saved.network === "airtel" ? "Airtel" : "MTN"})`}</dt><dd>- {formatMoney(fee)}</dd></div>
              <div className="flex justify-between border-t border-neutral-200 pt-1 font-semibold"><dt>You receive</dt><dd>{formatMoney(payoutNet(Number(amount) || 0, fee))}</dd></div>
            </dl>
            <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">{pending ? "Sending request…" : "Request payout"}</button>
            <p className="text-center text-xs text-neutral-500">{saved.method === "bank" ? "Bank transfers are sent by the eFarm team and can take a day or two. Your bank may charge its own fees." : Number(amount) < autoBelow ? "Sent to your phone straight away. If your payout details changed in the last day, the eFarm team checks it first." : "Larger payouts are checked by the eFarm team before they are sent, usually the same working day."}</p>
          </form>
        )}
      </AdminModal>
    </>
  );
}
/** Payout requests and where each one stands. */
export function PayoutHistory({ recent }: { recent: RecentPayout[] }) {
  return (
    <Card title="Payouts">
      {recent.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">No payouts yet. Use Withdraw to ask for your money.</p>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {recent.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{formatMoney(p.amount - (p.fee ?? 0))} <span className="font-normal text-neutral-500">· {mask(p)}{p.fee ? ` · ${formatMoney(p.amount)} less ${formatMoney(p.fee)} fee` : ""}</span></p>
                <p className="text-xs text-neutral-500">{formatDate(p.requestedAt.slice(0, 10))} · {statusLabel[p.status]}{p.status === "approved" && p.failure ? " (the last try did not go through, it will be sent again)" : ""}</p>
              </div>
              <StatusPill status={pill[p.status]} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
