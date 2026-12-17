import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import RegisterForm from "@/components/auth/RegisterForm";
import AuthCard from "@/components/layout/AuthCard";
import { homeFor } from "@/lib/accounts";
import { getSession } from "@/server/session";
import { getSettings } from "@/server/dal/settings";

export const metadata = { title: "Create your account | eFarm" };

async function RegisterBody({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const session = await getSession();
  if (session) redirect(homeFor[session.role]);
  const { role } = await searchParams;
  return <RegisterForm initialRole={role === "vet" || role === "seller" ? role : undefined} sellerFeePct={(await getSettings()).sellerFeePct} />;
}

export default function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  return (
    <AuthCard
      split
      title="Create your account"
      subtitle="Join eFarm to find, adopt and care for animals."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-primary-600 hover:underline">Sign in</Link></>}
    >
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-neutral-100" />}>
        <RegisterBody searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
