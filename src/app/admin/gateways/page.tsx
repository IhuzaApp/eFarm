import { headers } from "next/headers";
import GatewaysView from "@/components/admin/GatewaysView";
import { ErrorState } from "@/components/farm/StateViews";
import { getGatewayMonitor, refreshStaleGateways } from "@/server/dal/gateways";
import { requireSession } from "@/server/session";

export const metadata = { title: "Payment gateways | eFarm admin" };

export default async function AdminGatewaysPage() {
  const session = await requireSession("admin");
  // A gateway nobody has looked at lately is checked before the page is drawn, so the numbers are fresh.
  await refreshStaleGateways(session).catch(() => undefined);
  const monitor = await getGatewayMonitor(session).catch(() => null);
  if (!monitor) return <ErrorState title="Gateways are unavailable" text="We could not load the gateway status. Try again in a moment." />;

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const configuredUrl = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return <GatewaysView monitor={monitor} origin={configuredUrl || `${proto}://${host}`} />;
}
