import Navbar from "@/components/layout/Navbar";
import PublicTabBar from "@/components/layout/PublicTabBar";
import StoreHydrator from "@/components/layout/StoreHydrator";
import { getSession } from "@/server/session";

/**
 * The navbar and phone tab bar need to know who is signed in. They read the session here, on the server,
 * so the client components only receive the role and never see anything else about the account.
 */
export async function NavbarWithSession() {
  const session = await getSession();
  return (
    <>
      <StoreHydrator signedIn={!!session} />
      <Navbar role={session?.role ?? null} />
    </>
  );
}

export async function PublicTabBarWithSession() {
  const session = await getSession();
  return <PublicTabBar role={session?.role ?? null} />;
}
