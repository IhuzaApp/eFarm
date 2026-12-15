import Link from "next/link";
import { Lock } from "lucide-react";
import { Card } from "@/components/dashboard/ui";

/** The privacy note. It is always on, so there is nothing to change here. */
export function PrivacyCard() {
  return (
    <Card title="Privacy">
      <div className="flex items-start gap-3 rounded-2xl bg-primary-50 p-4">
        <Lock className="w-5 h-5 text-primary-700 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Approximate location only</p>
          <p className="text-sm text-neutral-600">Public listings and profiles show your city or region, never your home address. This is always on to protect pets and owners.</p>
        </div>
      </div>
    </Card>
  );
}

/** How a seller is paid. */
export function PayoutsCard() {
  return (
    <Card title="Payouts">
      <p className="text-sm text-neutral-600">Payments are held until the buyer confirms with their code, then added to your wallet. Open your <Link href="/seller/wallet" className="font-semibold text-primary-700 underline">wallet</Link> and choose Withdraw to be paid to your MTN Mobile Money number. The eFarm support team approves each payout.</p>
    </Card>
  );
}
