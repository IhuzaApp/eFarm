import AdminOverview from "@/components/admin/workspace/AdminOverview";
import { animalQueueItems, listingQueueItems, paymentQueueItems, payoutQueueItems, recordQueueItems, sellerQueueItems, vetQueueItems } from "@/lib/adminQueue";
import { getAdminStats, listListingsForAdmin, listRecordsForAdmin, listSellersForAdmin } from "@/server/dal/adminData";
import { listAuditEntries } from "@/server/dal/admin";
import { getFinanceData } from "@/server/dal/finance";
import { listEscrows } from "@/server/dal/orders";
import { listAnimalsForAdmin, listVets } from "@/server/dal/registry";
import { getSettings } from "@/server/dal/settings";
import { requireSession } from "@/server/session";

export default async function AdminOverviewPage() {
  const session = await requireSession("admin");
  const [escrows, animals, vets, finance, settings, sellers, listings, records, stats, audit] = await Promise.all([
    listEscrows(session), listAnimalsForAdmin(session), listVets(session), getFinanceData(session), getSettings(),
    listSellersForAdmin(session), listListingsForAdmin(session), listRecordsForAdmin(session), getAdminStats(session), listAuditEntries(session),
  ]);

  const items = [
    ...paymentQueueItems(escrows, settings.sellerFeePct), ...payoutQueueItems(finance?.payouts ?? []), ...animalQueueItems(animals), ...vetQueueItems(vets),
    ...sellerQueueItems(sellers), ...listingQueueItems(listings), ...recordQueueItems(records),
  ];
  return <AdminOverview serverItems={items} stats={stats} audit={audit} />;
}