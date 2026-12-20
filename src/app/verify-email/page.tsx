import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import VerifyEmailForm from "@/components/auth/VerifyEmailForm";
import AuthCard from "@/components/layout/AuthCard";

export const metadata = { title: "Confirm your email | eFarm" };

async function Body({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const email = ((await searchParams).email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) redirect("/login");
  return (
    <div className="space-y-5">
      <p className="text-center text-sm text-neutral-600">We sent a 6-digit code to <strong className="text-neutral-900">{email}</strong>. It works for 15 minutes.</p>
      <VerifyEmailForm email={email} />
    </div>
  );
}

export default function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  return (
    <AuthCard
      title="Confirm your email"
      subtitle="One last step to finish your account."
      back="/login"
      footer={<>Wrong address? <Link href="/register" className="font-semibold text-primary-600 hover:underline">Start again</Link></>}
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-neutral-100" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
