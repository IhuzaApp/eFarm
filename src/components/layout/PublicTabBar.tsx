"use client";

import { usePathname } from "next/navigation";
import { Heart, House, Search, Stethoscope, UserRound } from "lucide-react";
import TabBar from "@/components/layout/TabBar";
import { homeFor, type AccountRole } from "@/lib/accounts";
import { useFavorites } from "@/store/favorites";

/** Bottom navigation for the public site on phones. Saved and the board show only when signed in. */
export default function PublicTabBar({ role }: { role: AccountRole | null }) {
  const pathname = usePathname();
  const saved = useFavorites((s) => s.ids.length);
  const on = (...prefixes: string[]) => prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const canTrade = role === "buyer" || role === "seller";

  return (
    <TabBar
      label="Primary"
      items={[
        { href: "/", label: "Home", icon: House, active: pathname === "/" },
        { href: "/marketplace", label: "Browse", icon: Search, active: on("/marketplace", "/pets", "/farm") },
        { href: "/vets", label: "Vets", icon: Stethoscope, active: on("/vets") },
        ...(canTrade ? [{ href: "/favorites", label: "Saved", icon: Heart, active: on("/favorites"), badge: saved }] : []),
        role
          ? { href: homeFor[role], label: "Board", icon: UserRound, active: false }
          : { href: "/login", label: "Sign in", icon: UserRound, active: on("/login", "/register") },
      ]}
    />
  );
}
