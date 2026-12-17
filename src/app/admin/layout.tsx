import { Suspense } from "react";
import AdminShell from "@/components/admin/AdminShell";
import HidePublicChrome from "@/components/layout/HidePublicChrome";
import { listAdminOrders } from "@/server/dal/adminOrders";
import { listEscrows } from "@/server/dal/orders";
import { pendingPayoutCount } from "@/server/dal/finance";
import { adminWaiting } from "@/server/dal/adminData";
import { registryCounts } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

async function AdminGate({ children }: { children: React.ReactNode }) {
  // Only administrators get past this point. Every admin action and database read checks the role again.
  const session = await requireSession("admin");
  const [escrows, registry, orders, payouts, waiting] = await Promise.all([listEscrows(session), registryCounts(session), listAdminOrders(session), pendingPayoutCount(session), adminWaiting(session)]);

  return (
    <AdminShell
      admin={{ name: session.name, initials: session.initials }}
      serverCounts={{ held: escrows.filter((e) => e.state === "held").length, animals: registry.animals, vets: registry.vets, orders: orders.filter((o) => o.disputed).length, payouts, ...waiting }}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HidePublicChrome mode="all" />
      <Suspense fallback={<div className="min-h-screen flex-1 bg-neutral-100 p-4"><div className="h-full min-h-96 animate-pulse rounded-2xl bg-neutral-200" /></div>}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </>
  );
}
