import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import AuthCard from "@/components/layout/AuthCard";
import { landingFor } from "@/lib/accounts";
import { googleConfigured } from "@/server/google";
import { getSession } from "@/server/session";

export const metadata = { title: "Sign in | eFarm" };

type Params = Promise<{ next?: string; registered?: string; reset?: string; error?: string }>;

const googleErrors: Record<string, string> = {
  google_no_account: "There is no eFarm account for that Google email. Create an account first, then you can use Google to sign in.",
  google_pending: "Your account is waiting for approval. You can sign in once you are approved.",
  google_blocked: "This account can't sign in. Contact support if you think this is a mistake.",
  google_cancelled: "Google sign-in was cancelled.",
  google_failed: "We could not sign you in with Google. Try again, or use your email and password.",
  google_off: "Google sign-in is not available right now.",
};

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
  const { next, registered, reset, error } = await searchParams;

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
      {error && googleErrors[error] && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{googleErrors[error]}</p>}
      <LoginForm next={next} />
      {googleConfigured() && (
        <>
          <div className="flex items-center gap-3 text-xs text-neutral-400" aria-hidden><span className="h-px flex-1 bg-neutral-200" /> or <span className="h-px flex-1 bg-neutral-200" /></div>
          <a href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="flex w-full items-center justify-center gap-3 rounded-full border border-neutral-200 bg-white py-3 font-semibold text-neutral-800 shadow-sm hover:bg-neutral-50">
            <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
            Continue with Google
          </a>
        </>
      )}
    </div>
  );
}
