import AdminOrdersView from "@/components/admin/AdminOrdersView";
import { ErrorState } from "@/components/farm/StateViews";
import { listAdminOrders } from "@/server/dal/adminOrders";
import { requireSession } from "@/server/session";
import type { AdminOrderRow } from "@/lib/adminOrders";

export const metadata = { title: "Orders | eFarm admin" };

export default async function AdminOrdersPage() {
  const session = await requireSession("admin");
  let orders: AdminOrderRow[] | undefined;
  try {
    orders = await listAdminOrders(session);
  } catch {
    orders = undefined;
  }
  if (!orders) return <ErrorState title="Orders are unavailable" text="We could not load the orders. Try again in a moment." />;
  return <AdminOrdersView orders={orders} />;
}
