import ListingsView from "@/components/admin/ListingsView";
import { listListingsForAdmin } from "@/server/dal/adminData";
import { requireSession } from "@/server/session";

export default async function AdminListingsPage() {
  const session = await requireSession("admin");
  return <ListingsView listings={await listListingsForAdmin(session)} />;
}
