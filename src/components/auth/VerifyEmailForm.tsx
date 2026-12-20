"use client";

import { useActionState } from "react";
import { resendEmailCode, verifyEmail } from "@/app/actions/auth";
import { Field, inputClass, primaryButton } from "@/components/layout/AuthCard";
import type { FormState } from "@/lib/accounts";

export default function VerifyEmailForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyEmail, {});
  const [resent, resend, resending] = useActionState<FormState, FormData>(resendEmailCode, {});

  return (
    <div className="space-y-5">
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="email" value={email} />
        <Field id="code" label="6-digit code" error={state.fieldErrors?.code}>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus placeholder="000000" className={`${inputClass} text-center text-2xl font-bold tracking-[0.5em]`} />
        </Field>
        <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Checking…" : "Confirm email"}</button>
      </form>
      <form action={resend} className="text-center text-sm text-neutral-600">
        <input type="hidden" name="email" value={email} />
        {resent.ok ? (
          <p role="status" className="rounded-2xl bg-primary-50 px-4 py-3 text-primary-900">{resent.message}</p>
        ) : (
          <>
            Did not get it? Check your spam folder, or{" "}
            <button type="submit" disabled={resending} className="font-semibold text-primary-600 hover:underline disabled:opacity-60">{resending ? "Sending…" : "send a new code"}</button>.
          </>
        )}
      </form>
    </div>
  );
}
