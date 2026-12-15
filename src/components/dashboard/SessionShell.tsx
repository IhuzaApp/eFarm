import { Suspense } from "react";
import DashboardShell, { type NavContext, type NavItem } from "@/components/dashboard/DashboardShell";
import HidePublicChrome from "@/components/layout/HidePublicChrome";
import { requireSession, type AppRole } from "@/server/session";

interface Props {
  heading: string;
  /** The roles allowed in. A seller can also use the buyer side, so the buyer dashboard allows both. */
  role: AppRole | AppRole[];
  roleLabel: string;
  nav: NavItem[];
  /** Extra sidebar sections that appear inside one item, such as one animal. */
  context?: NavContext;
  children: React.ReactNode;
}

async function Shell({ heading, role, roleLabel, nav, context, children }: Props) {
  const session = await requireSession(...(Array.isArray(role) ? role : [role]));
  return (
    <DashboardShell heading={heading} role={roleLabel} name={session.name} initials={session.initials} nav={nav} context={context}>
      {children}
    </DashboardShell>
  );
}

/** The signed-in layout for owners, sellers and vets. It checks the session and role before anything renders. */
export default function SessionShell(props: Props) {
  return (
    <>
      <HidePublicChrome mode="app" />
      <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8"><div className="h-96 animate-pulse rounded-3xl bg-neutral-100" /></div>}>
        <Shell {...props} />
      </Suspense>
    </>
  );
}
