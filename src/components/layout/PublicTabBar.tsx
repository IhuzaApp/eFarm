"use client";

import { usePathname } from "next/navigation";
import { Heart, House, Search, UserRound } from "lucide-react";
import TabBar from "@/components/layout/TabBar";
import { useFavorites } from "@/store/favorites";

/** Bottom navigation for the public site on phones. */
export default function PublicTabBar() {
  const pathname = usePathname();
  const saved = useFavorites((s) => s.ids.length);
  const on = (...prefixes: string[]) => prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <TabBar
      label="Primary"
      items={[
        { href: "/", label: "Home", icon: House, active: pathname === "/" },
        { href: "/marketplace", label: "Browse", icon: Search, active: on("/marketplace", "/pets", "/farm") },
        { href: "/favorites", label: "Saved", icon: Heart, active: on("/favorites"), badge: saved },
        { href: "/dashboard", label: "Account", icon: UserRound, active: on("/login", "/register") },
      ]}
    />
  );
}
