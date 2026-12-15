import VeterinariansView from "@/components/admin/VeterinariansView";
import { listVets } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

export default async function AdminVeterinariansPage() {
  const session = await requireSession("admin");
  return <VeterinariansView vets={await listVets(session)} />;
}
