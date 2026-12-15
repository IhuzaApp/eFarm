import HealthView from "@/components/admin/HealthView";
import { ErrorState } from "@/components/farm/StateViews";
import { getHealthOverview } from "@/server/dal/health";
import { requireSession } from "@/server/session";
import type { HealthOverview } from "@/lib/health";

export const metadata = { title: "Health & activity | eFarm admin" };

export default async function AdminHealthPage() {
  const session = await requireSession("admin");
  let overview: HealthOverview | null = null;
  try {
    overview = await getHealthOverview(session);
  } catch {
    overview = null;
  }
  if (!overview) return <ErrorState title="The health overview is unavailable" text="We could not load it. Try again in a moment." />;
  return <HealthView overview={overview} />;
}
