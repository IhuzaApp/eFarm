import { Suspense } from "react";
import Link from "next/link";
import SellerTerms from "@/components/seller/SellerTerms";
import SellerUpgradeForm from "@/components/seller/SellerUpgradeForm";
import { getSession } from "@/server/session";
import { getSettings } from "@/server/dal/settings";

export const metadata = { title: "Sell on eFarm" };

const button = "inline-block rounded-full px-6 py-3 text-sm font-semibold";

async function SellAction() {
  const session = await getSession();

  if (!session) {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-bold">Ready to sell?</h2>
        <p className="mt-1 text-sm text-neutral-600">Sign in to become a seller, or create an account. You will see these terms again before anything changes.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/login?next=/sell" className={`${button} bg-primary-600 text-white hover:bg-primary-700`}>Sign in</Link>
          <Link href="/register?role=seller" className={`${button} border border-neutral-200 hover:bg-neutral-50`}>Create a seller account</Link>
        </div>
      </div>
    );
  }
  if (session.role === "seller") {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-bold">You are already a seller</h2>
        <p className="mt-1 text-sm text-neutral-600">Manage your animals, orders and wallet from your seller dashboard.</p>
        <Link href="/seller/dashboard" className={`mt-4 ${button} bg-primary-600 text-white hover:bg-primary-700`}>Open seller dashboard</Link>
      </div>
    );
  }
  if (session.role !== "buyer") {
    return <p className="rounded-3xl bg-white p-5 text-sm text-neutral-600 shadow-soft">Veterinarian and admin accounts can&apos;t sell animals. Use a separate owner account to sell.</p>;
  }
  return <SellerUpgradeForm feePct={(await getSettings()).sellerFeePct} />;
}

async function LiveTerms() {
  return <SellerTerms feePct={(await getSettings()).sellerFeePct} />;
}

export default function SellPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Sell on eFarm</h1>
        <p className="mt-2 text-neutral-600">Reach buyers across Rwanda, get paid safely, and keep a health record for every animal you sell. Here is what to know first.</p>
      </header>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-neutral-100" />}>
        <LiveTerms />
      </Suspense>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-3xl bg-neutral-100" />}>
        <SellAction />
      </Suspense>
    </div>
  );
}
