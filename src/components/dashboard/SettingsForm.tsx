"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { updateProfileAction } from "@/app/actions/profile";
import { Card } from "@/components/dashboard/ui";
import CountrySelect from "@/components/ui/CountrySelect";
import PhoneInput from "@/components/ui/PhoneInput";
import { sellerKinds } from "@/lib/accounts";
import { profileSchema, type Profile, type ProfileValues } from "@/lib/profile";

const kindLabels: Record<(typeof sellerKinds)[number], string> = { individual: "Individual", breeder: "Breeder", farm: "Farm or hatchery", rescue: "Shelter or rescue" };
const roleLabels: Record<Profile["accountRole"], string> = { buyer: "Animal owner", seller: "Seller", veterinarian: "Veterinarian", admin: "Administrator" };

const field = "w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50 disabled:text-neutral-500";

function Field({ id, label, error, hint, children, wide }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}

/** The signed-in person's own details. Every value starts as what is saved in their account. */
export default function SettingsForm({ profile }: { profile: Profile }) {
  const isSeller = !!profile.seller;
  const locked = !!profile.seller?.verified;
  const { email, accountRole, seller, ...values } = profile;
  const { register, control, handleSubmit, setError, reset, formState: { errors, isDirty, isSubmitting } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: values,
  });
  const [status, setStatus] = useState<{ kind: "saved" | "failed"; text: string } | undefined>();

  const onSubmit = async (data: ProfileValues) => {
    setStatus(undefined);
    const result = await updateProfileAction(data);
    if (result.ok) {
      reset(data);
      setStatus({ kind: "saved", text: "Your details are saved." });
      return;
    }
    for (const [name, message] of Object.entries(result.fieldErrors ?? {})) setError(name as keyof ProfileValues, { message });
    setStatus({ kind: "failed", text: result.message });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate onChange={() => setStatus(undefined)}>
      <Card title="Profile">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary-600 text-white text-2xl font-bold flex items-center justify-center shrink-0" aria-hidden>
            {profile.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
          </div>
          <div>
            <p className="font-semibold">{profile.fullName}</p>
            <p className="text-sm text-neutral-600">{roleLabels[accountRole]}{seller && ` · ${seller.verified ? "Verified seller" : `Seller ${seller.status}`}`}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Field id="fullName" label="Full name" error={errors.fullName?.message}>
            <input id="fullName" autoComplete="name" className={field} {...register("fullName")} />
          </Field>
          <Field id="email" label="Email" hint="This is how you sign in. It can't be changed here.">
            <input id="email" type="email" value={email} readOnly disabled className={field} />
          </Field>
          <Field id="phone" label="Phone" error={errors.phone?.message}>
            <Controller
              control={control}
              name="phone"
              render={({ field: f }) => <PhoneInput id="phone" value={f.value} onChange={f.onChange} countryName={values.country} invalid={!!errors.phone} />}
            />
          </Field>
          <Field id="country" label="Country" error={errors.country?.message}>
            <CountrySelect id="country" autoComplete="country-name" saved={values.country} className={field} {...register("country")} />
          </Field>
          <Field id="city" label="City" error={errors.city?.message}>
            <input id="city" autoComplete="address-level2" className={field} {...register("city")} />
          </Field>
          <Field id="district" label="District" error={errors.district?.message}>
            <input id="district" className={field} {...register("district")} />
          </Field>

          {isSeller && (
            <>
              <Field id="businessName" label="Business or seller name" error={errors.businessName?.message} hint={locked ? "Your seller account is verified, so the name and kind are locked." : undefined}>
                <input id="businessName" disabled={locked} className={field} {...register("businessName")} />
              </Field>
              <Field id="sellerKind" label="Kind of seller" error={errors.sellerKind?.message}>
                <select id="sellerKind" disabled={locked} className={field} {...register("sellerKind")}>
                  <option value="" disabled>Choose one</option>
                  {sellerKinds.map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
                </select>
              </Field>
              <Field id="about" label="About your business" error={errors.about?.message} wide>
                <textarea id="about" rows={3} className={field} {...register("about")} />
              </Field>
            </>
          )}
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={isSubmitting || !isDirty} className="rounded-full bg-primary-600 text-white px-8 py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          {isSubmitting ? "Saving…" : "Save changes"}
        </button>
        {status && (
          <p role={status.kind === "saved" ? "status" : "alert"} className={status.kind === "saved" ? "flex items-center gap-2 text-sm font-medium text-primary-700" : "text-sm font-medium text-rose-600"}>
            {status.kind === "saved" && <Check className="w-4 h-4" />} {status.text}
          </p>
        )}
      </div>
    </form>
  );
}
