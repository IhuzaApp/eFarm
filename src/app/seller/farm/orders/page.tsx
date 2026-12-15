import { PageHeader } from "@/components/dashboard/ui";
import OrdersTable from "@/components/farm/seller/OrdersTable";
import { getSellerOrders } from "@/server/dal/orders";
import { requireSession } from "@/server/session";

export default async function SellerOrdersPage() {
  const session = await requireSession("seller");
  const rows = await getSellerOrders(session);

  return (
    <div className="space-y-6">
      <PageHeader title="Orders" subtitle="Orders, reservations and pre-orders for your listings. Paid orders wait here for the buyer's code." />
      <OrdersTable rows={rows} />
    </div>
  );
}
