"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "@/app/actions/auth";
import { Field, inputClass } from "@/components/layout/AuthCard";
import type { FormState } from "@/lib/accounts";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.message && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.message}</p>}
      <Field id="password" label="New password" error={state.fieldErrors?.password ?? state.fieldErrors?.token}>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className={inputClass} />
        <span className="mt-1 block text-xs text-neutral-500">At least 10 characters, with a letter and a number.</span>
      </Field>
      <Field id="confirm" label="Confirm new password" error={state.fieldErrors?.confirm}>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 text-white py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
        {pending ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
