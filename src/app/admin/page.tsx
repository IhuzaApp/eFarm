import AdminOverview from "@/components/admin/workspace/AdminOverview";
import { animalQueueItems, paymentQueueItems, payoutQueueItems, vetQueueItems } from "@/lib/adminQueue";
import { getFinanceData } from "@/server/dal/finance";
import { listEscrows } from "@/server/dal/orders";
import { listAnimalsForAdmin, listVets } from "@/server/dal/registry";
import { getSettings } from "@/server/dal/settings";
import { requireSession } from "@/server/session";

export default async function AdminOverviewPage() {
  const session = await requireSession("admin");
  const [escrows, animals, vets, finance, settings] = await Promise.all([listEscrows(session), listAnimalsForAdmin(session), listVets(session), getFinanceData(session), getSettings()]);

  return <AdminOverview serverItems={[...paymentQueueItems(escrows, settings.sellerFeePct), ...payoutQueueItems(finance?.payouts ?? []), ...animalQueueItems(animals), ...vetQueueItems(vets)]} />;
}
