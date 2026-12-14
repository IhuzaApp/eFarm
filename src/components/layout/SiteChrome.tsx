"use client";

import { usePathname } from "next/navigation";
import PublicTabBar from "@/components/layout/PublicTabBar";

interface Props {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

const startsWith = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

/**
 * The public site chrome (navbar, footer and the phone tab bar). The admin console brings its own layout, so it skips this.
 * Signed-in areas (owner, seller and vet) supply their own tab bar and drop the footer on phones, like an app.
 */
export default function SiteChrome({ header, footer, children }: Props) {
  const pathname = usePathname();

  if (startsWith(pathname, "/admin")) return <>{children}</>;

  const inApp = ["/dashboard", "/seller", "/vet"].some((root) => startsWith(pathname, root));

  return (
    <>
      {header}
      <main className="flex-1">{children}</main>
      <div className={inApp ? "hidden lg:block" : undefined}>{footer}</div>
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] lg:hidden" />
      {!inApp && <PublicTabBar />}
    </>
  );
}
