import Link from "next/link";
import { Suspense } from "react";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import AuthCard from "@/components/layout/AuthCard";
import { resetTokenIsValid } from "@/server/dal/accounts";

// The link carries a secret, so the browser must not pass it on to other sites.
export const metadata = { title: "Reset password | eFarm", referrer: "no-referrer" };

type Params = Promise<{ token?: string }>;

export default function ResetPasswordPage({ searchParams }: { searchParams: Params }) {
  return (
    <AuthCard
      title="Choose a new password"
      subtitle="Pick a password you have not used before."
      footer={<Link href="/login" className="font-semibold text-primary-600 hover:underline">Back to sign in</Link>}
    >
      <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-neutral-100" />}>
        <ResetBody searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function ResetBody({ searchParams }: { searchParams: Params }) {
  const { token = "" } = await searchParams;
  if (!(await resetTokenIsValid(token))) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">This link has expired or was already used.</p>
        <Link href="/forgot-password" className="inline-block rounded-full bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Get a new link</Link>
      </div>
    );
  }
  return <ResetPasswordForm token={token} />;
}
