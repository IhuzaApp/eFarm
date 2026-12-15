"use client";

import { useActionState, useState } from "react";
import { register } from "@/app/actions/auth";
import { Field, inputClass } from "@/components/layout/AuthCard";
import SellerTerms from "@/components/seller/SellerTerms";
import CountrySelect from "@/components/ui/CountrySelect";
import PhoneInput from "@/components/ui/PhoneInput";
import { sellerKinds, type FormState } from "@/lib/accounts";

const kindLabels: Record<(typeof sellerKinds)[number], string> = { individual: "Individual", breeder: "Breeder", farm: "Farm or hatchery", rescue: "Shelter or rescue" };

// Two columns from the small breakpoint up, one on phones.
const pair = "grid gap-4 sm:grid-cols-2";
// The six personal details fill a wide card in three columns.
const triple = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

export default function RegisterForm({ initialRole, sellerFeePct }: { initialRole?: "vet" | "seller"; sellerFeePct?: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(register, {});
  const [role, setRole] = useState(state.values?.role ?? initialRole ?? "buyer");
  const [phone, setPhone] = useState(state.values?.phone ?? "");
  const v = state.values;
  const err = state.fieldErrors;

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.message && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.message}</p>}

      <Field id="role" label="I want to" error={err?.role}>
        <select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)} className={inputClass}>
          <option value="buyer">Buy or adopt animals and keep their records</option>
          <option value="seller">Sell or rehome animals</option>
          <option value="vet">Offer vet visits and update animal records as a veterinarian</option>
        </select>
      </Field>
      {role === "seller" && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">You can sign in straight away. Your seller profile is checked by our team before listings go live.</p>}
      {role === "vet" && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">We check your veterinary licence before you can sign in. You will be able to sign in once it is approved.</p>}

      <div className={triple}>
        <Field id="fullName" label="Full name" error={err?.fullName}>
          <input id="fullName" name="fullName" autoComplete="name" required defaultValue={v?.fullName} className={inputClass} />
        </Field>
        <Field id="email" label="Email" error={err?.email}>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v?.email} className={inputClass} />
        </Field>
        <Field id="phone" label="Phone number" error={err?.phone}>
          <input type="hidden" name="phone" value={phone} />
          <PhoneInput id="phone" value={phone} onChange={setPhone} countryName={v?.country ?? "Rwanda"} invalid={!!err?.phone} />
        </Field>
        <Field id="country" label="Country" error={err?.country}>
          <CountrySelect id="country" name="country" autoComplete="country-name" required defaultValue={v?.country ?? "Rwanda"} saved={v?.country} className={inputClass} />
        </Field>
        <Field id="city" label="City" error={err?.city}>
          <input id="city" name="city" autoComplete="address-level2" required defaultValue={v?.city} className={inputClass} />
        </Field>
        <Field id="district" label="District (optional)" error={err?.district}>
          <input id="district" name="district" defaultValue={v?.district} className={inputClass} />
        </Field>
      </div>

      {role === "seller" && (
        <>
          <div className={pair}>
            <Field id="businessName" label="Business or seller name" error={err?.businessName}>
              <input id="businessName" name="businessName" required defaultValue={v?.businessName} className={inputClass} />
            </Field>
            <Field id="sellerKind" label="What kind of seller are you?" error={err?.sellerKind}>
              <select id="sellerKind" name="sellerKind" defaultValue={v?.sellerKind ?? ""} required className={inputClass}>
                <option value="" disabled>Choose one</option>
                {sellerKinds.map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
              </select>
            </Field>
          </div>
          <SellerTerms compact feePct={sellerFeePct} />
          <div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="sellerTerms" defaultChecked={v?.sellerTerms === "on"} className="mt-0.5 w-4 h-4 shrink-0 accent-primary-600" />
              <span>I have read the fees and seller terms. I understand I am paid into my wallet after I enter the buyer&apos;s confirmation code.</span>
            </label>
            {err?.sellerTerms && <p role="alert" className="mt-1 text-sm text-rose-600">{err.sellerTerms}</p>}
          </div>
        </>
      )}
      {role === "vet" && (
        <div className={pair}>
          <Field id="clinic" label="Clinic or practice" error={err?.clinic}>
            <input id="clinic" name="clinic" required defaultValue={v?.clinic} className={inputClass} />
          </Field>
          <Field id="licence" label="Veterinary licence number" error={err?.licence}>
            <input id="licence" name="licence" required defaultValue={v?.licence} className={inputClass} />
          </Field>
        </div>
      )}

      <div className={pair}>
        <Field id="password" label="Password" error={err?.password}>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className={inputClass} />
          <p className="mt-1 text-xs text-neutral-500">At least 10 characters, with a letter and a number.</p>
        </Field>
        <Field id="confirm" label="Confirm password" error={err?.confirm}>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={inputClass} />
        </Field>
      </div>

      <div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" defaultChecked={v?.terms === "on"} className="mt-0.5 w-4 h-4 shrink-0 accent-primary-600" />
          <span>I agree to the Terms of Service and Privacy Policy.</span>
        </label>
        {err?.terms && <p role="alert" className="mt-1 text-sm text-rose-600">{err.terms}</p>}
      </div>

      <button type="submit" disabled={pending} className="w-full rounded-full bg-primary-600 text-white py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
        {pending ? "Creating your account…" : "Create account"}
      </button>
    </form>
  );
}
