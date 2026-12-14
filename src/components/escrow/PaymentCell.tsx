"use client";

import CodeEntry from "@/components/escrow/CodeEntry";
import { getEscrow } from "@/data/escrow";
import { cn } from "@/lib/utils";
import { escrowStatusOf, useAdminStore } from "@/store/admin";

/** Where the payment for an order stands, for the seller. When it is held, the seller can enter the buyer's code. */
export default function PaymentCell({ orderId }: { orderId: string }) {
  const decisions = useAdminStore((s) => s.decisions);
  const outcome = useAdminStore((s) => s.escrow[orderId]);
  const record = getEscrow(orderId);

  if (!record) return <span className="text-xs text-neutral-500">Not paid yet</span>;

  const status = escrowStatusOf(decisions, record);
  if (status === "Held") {
    return (
      <div>
        <p className="mb-1.5 text-xs font-semibold text-sky-700">Held for you</p>
        <CodeEntry orderId={orderId} />
      </div>
    );
  }

  const how = status === "Released" ? ((outcome?.by ?? record.releasedBy) === "Admin" ? "Released by an admin" : "Released with the buyer's code") : "Refunded to the buyer";
  return (
    <div>
      <p className={cn("text-xs font-semibold", status === "Released" ? "text-primary-700" : "text-neutral-600")}>{status === "Released" ? "Paid to your wallet" : "Refunded"}</p>
      <p className="text-xs text-neutral-500">{how}</p>
    </div>
  );
}
