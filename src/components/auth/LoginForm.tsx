"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { Field, inputClass } from "@/components/layout/AuthCard";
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
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        <Link href="/forgot-password" className="mt-1.5 inline-block text-sm font-medium text-primary-700 hover:underline">Forgot password?</Link>
      </Field>
      <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 text-white py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
