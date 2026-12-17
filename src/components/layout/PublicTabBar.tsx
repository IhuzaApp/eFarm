"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { CalendarClock, House, Search, Stethoscope, UserRound } from "lucide-react";
import TabBar from "@/components/layout/TabBar";
import { homeFor, type AccountRole } from "@/lib/accounts";

/**
 * Bottom navigation for the public site on phones. There is no menu at the top: everything lives here.
 * Pre-order shows when signed in. Signing in and creating an account are on the Sign in page.
 */
export default function PublicTabBar({ role }: { role: AccountRole | null }) {
  const pathname = usePathname();
  const upcoming = useSearchParams().get("type") === "upcoming";
  const on = (...prefixes: string[]) => prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const browsing = on("/marketplace", "/pets", "/farm", "/favorites");

  return (
    <TabBar
      label="Primary"
      items={[
        { href: "/", label: "Home", icon: House, active: pathname === "/" },
        { href: "/marketplace", label: "Browse", icon: Search, active: browsing && !(pathname === "/marketplace" && upcoming) },
        ...(role ? [{ href: "/marketplace?type=upcoming", label: "Pre-order", icon: CalendarClock, active: pathname === "/marketplace" && upcoming }] : []),
        { href: "/vets", label: "Vets", icon: Stethoscope, active: on("/vets") },
        role
          ? { href: homeFor[role], label: "Account", icon: UserRound, active: false }
          : { href: "/login", label: "Sign in", icon: UserRound, active: on("/login", "/register") },
      ]}
    />
  );
}
