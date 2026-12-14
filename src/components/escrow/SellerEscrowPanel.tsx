"use client";

import { Lock } from "lucide-react";
import { Card } from "@/components/dashboard/ui";
import CodeEntry from "@/components/escrow/CodeEntry";
import { escrowRecords, sellerPayout, SELLER_FEE_RATE } from "@/data/escrow";
import { DEMO_SELLER } from "@/lib/registry";
import { cn, formatMoney } from "@/lib/utils";
import { escrowStatusOf, useAdminStore } from "@/store/admin";

/** Payments held for the seller's orders, and what has been released to the wallet. */
export default function SellerEscrowPanel() {
  const decisions = useAdminStore((s) => s.decisions);
  const mine = escrowRecords.filter((e) => e.seller === DEMO_SELLER);

  const held = mine.filter((e) => escrowStatusOf(decisions, e) === "Held");
  const released = mine.filter((e) => escrowStatusOf(decisions, e) === "Released");
  const heldTotal = held.reduce((n, e) => n + e.amount, 0);
  const releasedTotal = released.reduce((n, e) => n + sellerPayout(e.amount), 0);

  return (
    <Card title="Payments held for your orders">
      <p className="-mt-2 mb-4 text-sm text-neutral-600">
        When a buyer pays, the money is held. After they receive their animals, they give you a confirmation code. Enter it to release the payment to your wallet ({SELLER_FEE_RATE * 100}% platform fee applies).
      </p>

      <div className="mb-5 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-2xl bg-sky-50 p-4"><p className="text-sky-900/70">Held for you</p><p className="text-2xl font-bold text-sky-900">{formatMoney(heldTotal)}</p></div>
        <div className="rounded-2xl bg-primary-50 p-4"><p className="text-primary-900/70">Released (after fee)</p><p className="text-2xl font-bold text-primary-900">{formatMoney(releasedTotal)}</p></div>
      </div>

      {mine.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">No paid orders yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {mine.map((e) => {
            const status = escrowStatusOf(decisions, e);
            return (
              <li key={e.orderId} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
                <div className="min-w-[12rem] flex-1">
                  <p className="font-semibold">{e.orderId} <span className="font-normal text-neutral-500">· {e.buyer}</span></p>
                  <p className="text-xs text-neutral-500">{e.item}</p>
                  {e.note && status === "Held" && <p className="mt-0.5 text-xs font-medium text-amber-700">{e.note}</p>}
                </div>
                <p className="w-24 text-right font-bold">{formatMoney(e.amount)}</p>
                <div className="min-w-[11rem]">
                  {status === "Held" ? (
                    <><p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-sky-700"><Lock className="h-3 w-3" aria-hidden /> Held</p><CodeEntry orderId={e.orderId} /></>
                  ) : (
                    <p className={cn("text-xs font-semibold", status === "Released" ? "text-primary-700" : "text-neutral-600")}>{status === "Released" ? `Released: ${formatMoney(sellerPayout(e.amount))} to your wallet` : "Refunded to the buyer"}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-xs text-neutral-500">Demo: no real money moves. Online payments are not enabled yet.</p>
    </Card>
  );
}
