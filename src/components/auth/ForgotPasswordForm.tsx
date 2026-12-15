"use client";

import { useActionState } from "react";
import Link from "next/link";
import { forgotPassword } from "@/app/actions/auth";
import { Field, inputClass } from "@/components/layout/AuthCard";
import type { FormState } from "@/lib/accounts";

export default function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(forgotPassword, {});

  if (state.ok) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">{state.message}</p>
        {state.devLink && (
          <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p>Development mode: no email service is connected yet, so you can continue here.</p>
            <Link href={state.devLink} className="mt-3 inline-block rounded-full bg-primary-600 px-6 py-2.5 font-semibold text-white hover:bg-primary-700">Reset my password</Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="email" label="Email" error={state.fieldErrors?.email}>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 text-white py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
