import { PageHeader } from "@/components/dashboard/ui";
import BuyerOrders from "@/components/dashboard/BuyerOrders";
import { getBuyerOrders } from "@/server/dal/orders";
import { getProfile } from "@/server/dal/profile";
import { requireSession } from "@/server/session";

export default async function OrdersPage() {
  const session = await requireSession("buyer", "seller");
  const [orders, profile] = await Promise.all([getBuyerOrders(session), getProfile(session)]);

  return (
    <>
      <PageHeader title="Orders" subtitle="Purchase and adoption requests, and where each one stands. Payments are held until you confirm you have received your animal." />
      <BuyerOrders orders={orders} defaultPhone={profile?.phone} />
    </>
  );
}
