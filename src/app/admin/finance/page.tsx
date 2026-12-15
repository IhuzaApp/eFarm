import FinanceView from "@/components/admin/FinanceView";
import { ErrorState } from "@/components/farm/StateViews";
import { getFinanceData } from "@/server/dal/finance";
import { listEscrows } from "@/server/dal/orders";
import { requireSession } from "@/server/session";
import type { FinanceData } from "@/lib/finance";
import type { HeldPayment } from "@/types/orders";

export const metadata = { title: "Finance | eFarm admin" };

export default async function AdminFinancePage() {
  const session = await requireSession("admin");
  let data: FinanceData | null = null;
  let escrows: HeldPayment[] = [];
  try {
    [data, escrows] = await Promise.all([getFinanceData(session), listEscrows(session)]);
  } catch {
    data = null;
  }
  if (!data) return <ErrorState title="Finance is unavailable" text="We could not load the finance data. Try again in a moment." />;
  // The session was read above, so this runs per request and the period filter agrees with the data.
  return <FinanceView data={data} escrows={escrows} nowIso={new Date().toISOString()} />;
}
