import { Suspense } from "react";
import { PublicTabBarWithSession } from "@/components/layout/SessionChrome";

interface Props {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The public site chrome: navbar, footer and the phone tab bar. On phones it works like an app: no footer, a floating tab bar at the
 * bottom. It does not look at the URL. Areas that bring
 * their own layout (the admin console, and the signed-in owner, seller and vet areas) hide the parts they do not
 * want with <HidePublicChrome />, so this works on pages whose address is only known at request time.
 */
export default function SiteChrome({ header, footer, children }: Props) {
  return (
    <>
      <div data-public-chrome="header">
        <Suspense fallback={<div className="sticky top-0 z-50 h-28 lg:h-16 border-b border-neutral-200/70 bg-background" />}>{header}</Suspense>
      </div>
      <main className="flex-1">{children}</main>
      <div data-public-chrome="footer" className="hidden lg:block">{footer}</div>
      <div data-public-chrome="spacer" aria-hidden className="h-[calc(5.5rem+env(safe-area-inset-bottom))] lg:hidden" />
      <div data-public-chrome="tabbar">
        <Suspense fallback={null}><PublicTabBarWithSession /></Suspense>
      </div>
    </>
  );
}
