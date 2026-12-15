"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote } from "lucide-react";
import { requestPayoutAction } from "@/app/actions/payments";
import AdminModal from "@/components/admin/AdminModal";
import { Card, StatusPill } from "@/components/dashboard/ui";
import { MOBILE_ERROR, mobileOf } from "@/lib/payments";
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
  failure?: string;
}

const statusLabel: Record<RecentPayout["status"], string> = {
  pending: "Waiting for approval",
  approved: "Approved, waiting to be sent",
  processing: "Sending to your mobile money",
  paid: "Paid",
  rejected: "Declined",
};
const pill: Record<RecentPayout["status"], string> = { pending: "Pending", approved: "Approved", processing: "Requested", paid: "Completed", rejected: "Declined" };

const mask = (account?: string) => (account ? `Mobile money ••••${account.slice(-4)}` : "");

/** A button for asking to be paid out to an MTN or Airtel number, and the list of past requests. */
export default function PayoutRequest({ requestable, fees, minAmount, defaultPhone, className }: { requestable: number; fees: { mtn: FeeRule; airtel: FeeRule }; minAmount: number; defaultPhone?: string; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.floor(requestable)));
  const [phone, setPhone] = useState(() => (mobileOf(defaultPhone ?? "") ? defaultPhone! : ""));
  const [errors, setErrors] = useState<{ amount?: string; phone?: string; form?: string }>({});
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  // The fee follows the network of the number typed, MTN until it is clearly Airtel.
  const network = mobileOf(phone)?.method ?? "mtn";
  const fee = feeOf(fees[network], Number(amount) || 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!mobileOf(phone)) return setErrors({ phone: MOBILE_ERROR });
    if (!Number.isInteger(value) || value < minAmount) return setErrors({ amount: `The smallest payout is ${formatMoney(minAmount).replace("RWF ", "")}.` });
    if (value > requestable) return setErrors({ amount: `You can ask for up to ${formatMoney(requestable)}.` });
    setErrors({});
    startTransition(async () => {
      const result = await requestPayoutAction({ amount: value, phone });
      if (result.ok) {
        setDone(true);
        router.refresh();
      } else setErrors(result.field ? { [result.field]: result.error } : { form: result.error });
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setDone(false); setErrors({}); setAmount(String(Math.floor(requestable))); setOpen(true); }}
        disabled={requestable < minAmount}
        className={className ?? "inline-flex items-center gap-2 rounded-full bg-accent-500 px-6 py-2.5 text-sm font-semibold hover:bg-accent-600 disabled:opacity-60"}
      >
        <Banknote className="h-4 w-4" aria-hidden /> Withdraw
      </button>

      <AdminModal open={open} onClose={() => !pending && setOpen(false)} title="Withdraw to mobile money" description={`You can ask for up to ${formatMoney(requestable)}`} size="sm">
        {done ? (
          <div role="status" className="space-y-4">
            <p className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">Your request is with the eFarm support team. When it is approved, the money is sent to your mobile money number and leaves your wallet once it is confirmed.</p>
            <button type="button" onClick={() => setOpen(false)} className="w-full rounded-full bg-primary-600 py-3 font-semibold text-white hover:bg-primary-700">Done</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <label htmlFor="payout-amount" className="mb-1.5 block text-sm font-semibold">Amount (RWF)</label>
              <input id="payout-amount" type="number" inputMode="numeric" min={minAmount} max={Math.floor(requestable)} step={1} data-autofocus value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!!errors.amount} className="w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              {errors.amount && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.amount}</p>}
            </div>
            <div>
              <label htmlFor="payout-phone" className="mb-1.5 block text-sm font-semibold">MTN or Airtel number to receive it</label>
              <input id="payout-phone" type="tel" inputMode="tel" placeholder="078 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errors.phone} className="w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              {errors.phone && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.phone}</p>}
            </div>
            {errors.form && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{errors.form}</p>}
            <dl className="space-y-1 rounded-2xl bg-neutral-50 px-4 py-3 text-sm">
              <div className="flex justify-between"><dt className="text-neutral-600">Taken from your wallet</dt><dd>{formatMoney(Number(amount) || 0)}</dd></div>
              <div className="flex justify-between"><dt className="text-neutral-600">Payout fee ({network === "airtel" ? "Airtel" : "MTN"})</dt><dd>- {formatMoney(fee)}</dd></div>
              <div className="flex justify-between border-t border-neutral-200 pt-1 font-semibold"><dt>You receive</dt><dd>{formatMoney(payoutNet(Number(amount) || 0, fee))}</dd></div>
            </dl>
            <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">{pending ? "Sending request…" : "Request payout"}</button>
            <p className="text-center text-xs text-neutral-500">The eFarm support team approves each payout. MTN (078, 079) and Airtel (072, 073) Rwanda numbers can receive one.</p>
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
                <p className="font-semibold">{formatMoney(p.amount - (p.fee ?? 0))} <span className="font-normal text-neutral-500">· {mask(p.account)}{p.fee ? ` · ${formatMoney(p.amount)} less ${formatMoney(p.fee)} fee` : ""}</span></p>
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
