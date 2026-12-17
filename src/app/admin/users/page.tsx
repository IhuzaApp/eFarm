import UsersView from "@/components/admin/UsersView";
import { listUsersForAdmin } from "@/server/dal/adminData";
import { requireSession } from "@/server/session";

export default async function AdminUsersPage() {
  const session = await requireSession("admin");
  return <UsersView users={await listUsersForAdmin(session)} selfId={session.userId} />;
}
