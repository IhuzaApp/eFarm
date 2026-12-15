import AuditLogView from "@/components/admin/AuditLogView";
import { listAuditEntries } from "@/server/dal/admin";
import { requireSession } from "@/server/session";

export default async function AdminAuditLogPage() {
  const session = await requireSession("admin");
  return <AuditLogView serverEntries={await listAuditEntries(session)} />;
}
