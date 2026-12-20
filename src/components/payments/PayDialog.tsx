"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Smartphone } from "lucide-react";
import { paymentOptionsAction, startPaymentAction } from "@/app/actions/payments";
import AdminModal from "@/components/admin/AdminModal";
import { AIRTEL_ERROR, MTN_ERROR, mobileOf, normalizeAirtel, normalizeMtn, payMethods, type PayMethod, type PaymentOptions, type PayPurpose } from "@/lib/payments";
import { cn, formatMoney } from "@/lib/utils";
import { defaultSettings, quotePayment, type DepositPercent } from "@/lib/settings";

interface Props {
  purpose: PayPurpose;
  /** The order number or the booking number. */
  reference: string;
  amount: number;
  title: string;
  /** The person's phone number on file, offered as the number to pay from when it is an MTN or Airtel Rwanda number. */
  defaultPhone?: string;
  className?: string;
  children?: React.ReactNode;
}

const icons: Record<PayMethod, typeof Smartphone> = { mtn: Smartphone, airtel: Smartphone, card: CreditCard };

/** A button that opens the choice of how to pay, then continues on the payment status page. */
export default function PayDialog({ purpose, reference, amount, title, defaultPhone, className, children }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<PaymentOptions | undefined>();
  const [method, setMethod] = useState<PayMethod>(() => mobileOf(defaultPhone ?? "")?.method ?? "mtn");
  const [phone, setPhone] = useState(() => (mobileOf(defaultPhone ?? "") ? defaultPhone! : ""));
  const [error, setError] = useState<string | undefined>();
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const [depositPercent, setDepositPercent] = useState<DepositPercent>(100);
  const settings = options?.settings ?? defaultSettings;
  const quote = quotePayment(settings, amount, depositPercent, purpose);
  const cancelPct = purpose === "vet_booking" ? settings.bookingCancelPct : settings.orderCancelPct;

  // What can be chosen depends on which gateways are up, so it is asked each time the dialog opens.
  const openDialog = () => {
    setOpen(true);
    setError(undefined);
    setPhoneError(undefined);
    startTransition(async () => {
      const next = await paymentOptionsAction();
      setOptions(next);
      // A method that is down is never left selected.
      setMethod((current) => {
        if (!next.unavailable[current]) return current;
        return (["mtn", "card", "airtel"] as PayMethod[]).find((m) => !next.unavailable[m]) ?? current;
      });
    });
  };

  const isBlocked = (m: PayMethod) => !!options?.unavailable[m];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    setPhoneError(undefined);
    if (method === "mtn" && !normalizeMtn(phone)) return setPhoneError(MTN_ERROR);
    if (method === "airtel" && !normalizeAirtel(phone)) return setPhoneError(AIRTEL_ERROR);
    startTransition(async () => {
      const result = await startPaymentAction({ purpose, reference, method, depositPercent, phone: method === "card" ? undefined : phone });
      if (result.ok) return router.push(`/pay/${result.attemptId}`);
      if (result.field === "phone") setPhoneError(result.error);
      else setError(result.error);
    });
  };

  return (
    <>
      <button type="button" onClick={openDialog} className={className ?? "rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700"}>
        {children ?? `Pay ${formatMoney(amount)}`}
      </button>
      <AdminModal open={open} onClose={() => !pending && setOpen(false)} title="Choose how to pay" description={`${title} · ${formatMoney(amount)}`} size="sm">
        <form onSubmit={submit} noValidate className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">How much to pay now</legend>
            <div className="grid grid-cols-2 gap-2">
              {[...settings.depositOptions].sort((a, b) => a - b).map((pct) => (
                <label key={pct} className={cn("cursor-pointer rounded-2xl border p-3 text-center text-sm", depositPercent === pct ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
                  <input type="radio" name="deposit" value={pct} checked={depositPercent === pct} onChange={() => setDepositPercent(pct)} className="sr-only" />
                  <span className="block font-semibold">{pct === 100 ? "Pay in full" : `${pct}% deposit`}</span>
                  <span className="block text-xs text-neutral-500">{formatMoney(Math.round((amount * pct) / 100))}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <dl className="space-y-1 rounded-2xl bg-neutral-50 px-4 py-3 text-sm">
            <div className="flex justify-between"><dt className="text-neutral-600">{depositPercent === 100 ? "Price" : `Deposit (${depositPercent}%)`}</dt><dd>{formatMoney(quote.deposit)}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-600">eFarm service fee{purpose === "order" ? ` (${settings.buyerOrderFeePct}%)` : ""}</dt><dd>{formatMoney(quote.serviceFee)}</dd></div>
            <div className="flex justify-between border-t border-neutral-200 pt-1 font-semibold"><dt>You pay now</dt><dd>{formatMoney(quote.charge)}</dd></div>
            {quote.balance > 0 && <p className="pt-1 text-xs text-neutral-500">The other {formatMoney(quote.balance)} is paid directly when you {purpose === "vet_booking" ? "visit the vet" : "receive your animal"}.</p>}
          </dl>
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
            {purpose === "vet_booking"
              ? `If you cancel this booking after paying, eFarm keeps ${cancelPct}% of ${depositPercent === 100 ? "your payment" : "the deposit"} (${formatMoney(Math.round((quote.deposit * cancelPct) / 100))}) and returns the rest. You cannot cancel when the visit is ${settings.bookingCancelLockHours} hours away or less (${settings.bookingSameDayLockHours} hours if you booked for the same day).`
              : `If you cancel this order after paying, eFarm keeps ${cancelPct}% of ${depositPercent === 100 ? "the price" : "the deposit"} (${formatMoney(Math.round((quote.deposit * cancelPct) / 100))}) and returns the rest. For a pre-order the fee is ${settings.preorderCancelPct}%, and it cannot be cancelled once the animals are close to ready.`}
          </p>

          <fieldset className="space-y-2">
            <legend className="sr-only">Payment method</legend>
            {payMethods.map((m) => {
              const Icon = icons[m.id];
              const blocked = isBlocked(m.id);
              const selected = !blocked && method === m.id;
              return (
                <label
                  key={m.id}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-3 transition-colors",
                    blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                    selected ? "border-primary-500 bg-primary-50" : "border-neutral-200",
                    !blocked && !selected && "hover:border-primary-300",
                  )}
                >
                  <input type="radio" name="method" value={m.id} disabled={blocked} checked={selected} onChange={() => setMethod(m.id)} className="mt-1 accent-primary-600" />
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-neutral-600" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{m.label}{blocked && <span className="ml-2 rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] font-bold uppercase">Unavailable</span>}</span>
                    <span className="block text-xs text-neutral-500">{blocked ? options?.unavailable[m.id] : m.hint}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          {method !== "card" && (
            <div>
              <label htmlFor="pay-phone" className="mb-1.5 block text-sm font-semibold">{method === "airtel" ? "Airtel number to pay from" : "MTN number to pay from"}</label>
              <input
                id="pay-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                data-autofocus
                placeholder={method === "airtel" ? "073 000 0000" : "078 000 0000"}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!phoneError}
                className="w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              {phoneError && <p role="alert" className="mt-1 text-sm text-rose-600">{phoneError}</p>}
            </div>
          )}
          {method === "card" && <p className="rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-600">You will enter your card on a secure payment page. eFarm never sees your card number.</p>}

          {error && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

          <button type="submit" disabled={pending || !options || isBlocked(method)} className="w-full rounded-full bg-primary-600 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
            {pending ? "Please wait…" : `Pay ${formatMoney(quote.charge)}`}
          </button>
          <p className="text-center text-xs text-neutral-500">Your money is held safely until you confirm. The seller or vet is paid only after you give them your confirmation code.</p>
        </form>
      </AdminModal>
    </>
  );
}
