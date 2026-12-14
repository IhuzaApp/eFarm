import { PageHeader } from "@/components/dashboard/ui";
import BuyerOrders from "@/components/dashboard/BuyerOrders";

export default function OrdersPage() {
  return (
    <>
      <PageHeader title="Orders" subtitle="Purchase and adoption requests, and where each one stands. Payments are held until you confirm you have received your animal." />
      <BuyerOrders />
    </>
  );
}
