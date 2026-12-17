"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { Field, inputClass, primaryButton } from "@/components/layout/AuthCard";
import PasswordInput from "@/components/auth/PasswordInput";
import type { FormState } from "@/lib/accounts";

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={action} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {state.message && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.message}</p>}
      <Field id="email" label="Email" error={state.fieldErrors?.email}>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} className={inputClass} />
      </Field>
      <Field id="password" label="Password" error={state.fieldErrors?.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
        <Link href="/forgot-password" className="mt-2 block px-1 text-right text-sm font-medium text-neutral-700 hover:text-primary-700 hover:underline">Forgot password?</Link>
      </Field>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
