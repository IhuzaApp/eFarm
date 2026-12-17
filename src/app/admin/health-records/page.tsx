import HealthRecordsView from "@/components/admin/HealthRecordsView";
import { listRecordsForAdmin } from "@/server/dal/adminData";
import { requireSession } from "@/server/session";

export default async function AdminHealthRecordsPage() {
  const session = await requireSession("admin");
  return <HealthRecordsView records={await listRecordsForAdmin(session)} />;
}
