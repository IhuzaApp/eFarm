"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthCard, { Field, inputClass } from "@/components/layout/AuthCard";

const schema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  // Demo only: real sign-in (SSO) and session handling will be enforced by the backend.
  const onSubmit = async () => router.push("/dashboard");

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to manage your pets and requests."
      footer={<>New to PetConnect? <Link href="/register" className="font-semibold text-primary-600 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field id="email" label="Email" error={errors.email?.message}>
          <input id="email" type="email" autoComplete="email" className={inputClass} {...register("email")} />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <input id="password" type="password" autoComplete="current-password" className={inputClass} {...register("password")} />
        </Field>
        <button type="submit" disabled={isSubmitting} className="w-full rounded-full bg-primary-600 text-white py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60">
          Sign in
        </button>
      </form>
    </AuthCard>
  );
}
