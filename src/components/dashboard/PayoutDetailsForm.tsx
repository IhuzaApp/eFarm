"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, Smartphone } from "lucide-react";
import { savePayoutAccountAction } from "@/app/actions/payoutAccount";
import { Card } from "@/components/dashboard/ui";
import { describePayoutAccount, type PayoutAccount, type PayoutMethod } from "@/lib/payout-account";
import { cn } from "@/lib/utils";

const field = "w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

function Field({ id, label, error, hint, children, wide }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}

const methods: { id: PayoutMethod; title: string; text: string; icon: typeof Smartphone }[] = [
  { id: "mobile_money", title: "Mobile money", text: "MTN or Airtel, paid in minutes", icon: Smartphone },
  { id: "bank", title: "Bank account", text: "Bank transfer, sent by our team", icon: Building2 },
];

/** Where a seller or vet wants their money sent. Saving asks for the account password. */
export default function PayoutDetailsForm({ account }: { account?: PayoutAccount }) {
  const router = useRouter();
  const [method, setMethod] = useState<PayoutMethod>(account?.method ?? "mobile_money");
  const [values, setValues] = useState({
    accountName: account?.accountName ?? "",
    mobileNumber: account?.mobileNumber ? `0${account.mobileNumber.slice(3)}` : "",
    bankName: account?.bankName ?? "",
    bankCountry: account?.bankCountry ?? "Rwanda",
    accountNumber: account?.accountNumber ?? "",
    swiftCode: account?.swiftCode ?? "",
    branch: account?.branch ?? "",
    password: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | undefined>();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setMessage(undefined);
    setSaved(false);
    startTransition(async () => {
      const result = await savePayoutAccountAction({ method, ...values });
      if (result.ok) {
        setSaved(true);
        setValues((v) => ({ ...v, password: "" }));
        router.refresh();
      } else {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.error);
      }
    });
  };

  return (
    <Card title="Payout details">
      <p className="mb-4 text-sm text-neutral-600">
        Tell us where to send your money. It is only used for payouts you ask for from your wallet, and only eFarm staff who pay you can see it.
        {account && <> Now: <strong>{describePayoutAccount(account)}</strong>.</>}
      </p>
      <form onSubmit={submit} noValidate className="space-y-5">
        <fieldset>
          <legend className="sr-only">How you want to be paid</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {methods.map(({ id, title, text, icon: Icon }) => (
              <label key={id} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-4", method === id ? "border-primary-500 bg-primary-50" : "border-neutral-200 hover:border-primary-300")}>
                <input type="radio" name="method" value={id} checked={method === id} onChange={() => setMethod(id)} className="sr-only" />
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-700 shadow-sm"><Icon className="h-5 w-5" aria-hidden /></span>
                <span><span className="block font-semibold">{title}</span><span className="block text-xs text-neutral-600">{text}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="pd-name" label={method === "bank" ? "Name on the bank account" : "Name on the mobile money account"} error={errors.accountName} wide>
            <input id="pd-name" autoComplete="name" value={values.accountName} onChange={set("accountName")} aria-invalid={!!errors.accountName} className={field} />
          </Field>

          {method === "mobile_money" ? (
            <Field id="pd-mobile" label="MTN or Airtel number" error={errors.mobileNumber} hint="078 and 079 are MTN, 072 and 073 are Airtel." wide>
              <input id="pd-mobile" type="tel" inputMode="tel" placeholder="078 000 0000" value={values.mobileNumber} onChange={set("mobileNumber")} aria-invalid={!!errors.mobileNumber} className={field} />
            </Field>
          ) : (
            <>
              <Field id="pd-bank" label="Bank name" error={errors.bankName}>
                <input id="pd-bank" value={values.bankName} onChange={set("bankName")} aria-invalid={!!errors.bankName} className={field} />
              </Field>
              <Field id="pd-country" label="Bank country" error={errors.bankCountry}>
                <input id="pd-country" value={values.bankCountry} onChange={set("bankCountry")} aria-invalid={!!errors.bankCountry} className={field} />
              </Field>
              <Field id="pd-account" label="Account number or IBAN" error={errors.accountNumber}>
                <input id="pd-account" autoComplete="off" value={values.accountNumber} onChange={set("accountNumber")} aria-invalid={!!errors.accountNumber} className={field} />
              </Field>
              <Field id="pd-swift" label="SWIFT / BIC code" error={errors.swiftCode} hint="8 or 11 letters and numbers, for example BKIGRWRW.">
                <input id="pd-swift" autoComplete="off" maxLength={11} value={values.swiftCode} onChange={set("swiftCode")} aria-invalid={!!errors.swiftCode} className={cn(field, "uppercase")} />
              </Field>
              <Field id="pd-branch" label="Branch (optional)" error={errors.branch} wide>
                <input id="pd-branch" value={values.branch} onChange={set("branch")} className={field} />
              </Field>
            </>
          )}

          <Field id="pd-password" label="Your eFarm password" error={errors.password} hint="We ask every time payout details change, to keep your money safe." wide>
            <input id="pd-password" type="password" autoComplete="current-password" value={values.password} onChange={set("password")} aria-invalid={!!errors.password} className={field} />
          </Field>
        </div>

        {message && !Object.keys(errors).length && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</p>}
        {saved && <p role="status" className="flex items-center gap-2 rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900"><Check className="h-4 w-4" aria-hidden /> Payout details saved. We emailed you to confirm the change.</p>}
        <button type="submit" disabled={pending} className="rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">{pending ? "Saving…" : "Save payout details"}</button>
      </form>
    </Card>
  );
}
