"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthCard, { Field, inputClass } from "@/components/layout/AuthCard";

const schema = z
  .object({
    name: z.string().min(2, "Enter your full name"),
    email: z.string().min(1, "Email is required").email("Enter a valid email"),
    role: z.enum(["buyer", "seller", "vet"]),
    password: z.string().min(8, "Use at least 8 characters"),
    confirm: z.string(),
    terms: z.boolean().refine((v) => v, "You must accept the terms"),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { role: "buyer", terms: false },
  });

  // Demo only: account creation and verification will be handled by the backend.
  const onSubmit = async () => router.push("/dashboard");

  return (
    <AuthCard
      title="Create your account"
      subtitle="Join PetConnect to find, adopt and care for pets."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-primary-600 hover:underline">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field id="name" label="Full name" error={errors.name?.message}>
          <input id="name" autoComplete="name" className={inputClass} {...register("name")} />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <input id="email" type="email" autoComplete="email" className={inputClass} {...register("email")} />
        </Field>
        <Field id="role" label="I want to" error={errors.role?.message}>
          <select id="role" className={inputClass} {...register("role")}>
            <option value="buyer">Buy or adopt a pet</option>
            <option value="seller">Sell or rehome pets (verification required)</option>
            <option value="vet">Manage records as a veterinarian (verification required)</option>
          </select>
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <input id="password" type="password" autoComplete="new-password" className={inputClass} {...register("password")} />
        </Field>
        <Field id="confirm" label="Confirm password" error={errors.confirm?.message}>
          <input id="confirm" type="password" autoComplete="new-password" className={inputClass} {...register("confirm")} />
        </Field>
        <div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 w-4 h-4 accent-primary-600" {...register("terms")} />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>
          {errors.terms && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.terms.message}</p>}
        </div>
        <button type="submit" disabled={isSubmitting} className="w-full rounded-full bg-primary-600 text-white py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
          Create account
        </button>
      </form>
    </AuthCard>
  );
}
