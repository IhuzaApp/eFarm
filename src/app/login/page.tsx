import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import AuthCard from "@/components/layout/AuthCard";
import { landingFor } from "@/lib/accounts";
import { getSession } from "@/server/session";

export const metadata = { title: "Sign in | eFarm" };

type Params = Promise<{ next?: string; registered?: string; reset?: string }>;

export default function LoginPage({ searchParams }: { searchParams: Params }) {
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to manage your animals, orders and records."
      footer={<>New to eFarm? <Link href="/register" className="font-semibold text-primary-600 hover:underline">Create an account</Link></>}
    >
      <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-neutral-100" />}>
        <LoginBody searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function LoginBody({ searchParams }: { searchParams: Params }) {
  const { next, registered, reset } = await searchParams;

  // Someone who is already signed in goes straight to their own board.
  const session = await getSession();
  if (session) redirect(landingFor(session.role, next));

  return (
    <div className="space-y-4">
      {reset === "1" && <p role="status" className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">Your password was changed. Sign in with the new one.</p>}
      {registered === "vet" && (
        <p role="status" className="rounded-2xl bg-primary-50 px-4 py-3 text-sm text-primary-900">
          Your account was created. We check your ID, selfie and veterinary certificate first, and you can sign in once you are approved.
        </p>
      )}
      <LoginForm next={next} />
    </div>
  );
}
