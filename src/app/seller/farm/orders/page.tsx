import { PageHeader } from "@/components/dashboard/ui";
import { SampleDataNote } from "@/components/farm/badges";
import OrdersTable, { type OrderRow } from "@/components/farm/seller/OrdersTable";
import { OWN_FARM_ID, farmListings, farmOrders } from "@/data/farm";

export default function SellerFarmOrdersPage() {
  const titles = new Map(farmListings.filter((l) => l.farm.id === OWN_FARM_ID).map((l) => [l.id, l.title]));
  const rows: OrderRow[] = farmOrders
    .filter((o) => titles.has(o.listingId))
    .map((order) => ({ order, listingTitle: titles.get(order.listingId) ?? order.listingId }));

  return (
    <div className="space-y-6">
      <PageHeader title="Farm orders" subtitle="Orders, reservations and pre-orders for your farm listings." />
      <SampleDataNote>Sample data. Online payments are not enabled yet, so nothing here has been paid.</SampleDataNote>
      <OrdersTable rows={rows} />
    </div>
  );
}
