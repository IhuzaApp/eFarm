import AdminAnimalsView from "@/components/admin/AdminAnimalsView";
import { listAnimalsForAdmin } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

export default async function AdminAnimalsPage() {
  const session = await requireSession("admin");
  return <AdminAnimalsView animals={await listAnimalsForAdmin(session)} />;
}
