import SellersView from "@/components/admin/SellersView";
import { listSellersForAdmin } from "@/server/dal/adminData";
import { requireSession } from "@/server/session";

export default async function AdminSellersPage() {
  const session = await requireSession("admin");
  return <SellersView sellers={await listSellersForAdmin(session)} />;
}