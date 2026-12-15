import CodeEntry from "@/components/escrow/CodeEntry";
import { cn } from "@/lib/utils";
import type { Payment } from "@/types/orders";

/** Where the payment for an order stands, for the seller. When it is held, the seller can enter the buyer's code. */
export default function PaymentCell({ orderId, payment }: { orderId: string; payment: Payment | null }) {
  if (!payment) return <span className="text-xs text-neutral-500">Not paid yet</span>;

  if (payment.state === "held") {
    return (
      <div>
        <p className="mb-1.5 text-xs font-semibold text-sky-700">Held for you</p>
        <CodeEntry orderId={orderId} failedAttempts={payment.failedAttempts} />
      </div>
    );
  }

  const how = payment.state === "released" ? (payment.releasedBy === "admin" ? "Released by an admin" : "Released with the buyer's code") : "Refunded to the buyer";
  return (
    <div>
      <p className={cn("text-xs font-semibold", payment.state === "released" ? "text-primary-700" : "text-neutral-600")}>{payment.state === "released" ? "Paid to your wallet" : "Refunded"}</p>
      <p className="text-xs text-neutral-500">{how}</p>
    </div>
  );
}
