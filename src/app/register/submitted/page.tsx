import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, Clock } from "lucide-react";
import AuthCard, { primaryButton } from "@/components/layout/AuthCard";

export const metadata = { title: "Sent for review | eFarm" };

async function Body({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const seller = (await searchParams).role === "seller";
  return (
    <div className="space-y-5 text-center">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 text-primary-600">
        <CheckCircle2 className="h-10 w-10" aria-hidden />
      </span>
      <p className="text-sm text-neutral-600">
        {seller
          ? "Our team is checking your ID and selfie. You can set up your shop now, and your listings go live once you are verified."
          : "Our team is checking your ID, selfie and veterinary certificate. You can sign in as soon as you are approved."}
      </p>
      <p className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <Clock className="h-4 w-4 shrink-0" aria-hidden /> Checks usually take one or two working days.
      </p>
      <Link href={seller ? "/seller/dashboard" : "/login?registered=vet"} className={`${primaryButton} block`}>
        {seller ? "Go to my dashboard" : "Back to sign in"}
      </Link>
    </div>
  );
}

export default function SubmittedPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  return (
    <AuthCard
      title="Sent for review"
      subtitle="Thank you. We have your documents."
      back="/login"
      footer={<>Already approved? <Link href="/login" className="font-semibold text-primary-600 hover:underline">Sign in</Link></>}
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-neutral-100" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
