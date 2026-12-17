import SessionShell from "@/components/dashboard/SessionShell";
import type { NavItem } from "@/components/dashboard/DashboardShell";

const nav: NavItem[] = [
  { href: "/seller/dashboard", label: "Overview", icon: "store" },
  { href: "/seller/listings", label: "Listings", icon: "listings", also: ["/seller/farm"] },
  { href: "/seller/animals", label: "My animals", short: "Animals", icon: "pets", more: true },
  { href: "/seller/farm/orders", label: "Orders", icon: "orders" },
  { href: "/seller/wallet", label: "Wallet", icon: "wallet" },
  { href: "/vets/bookings", label: "Vet visits", short: "Vets", icon: "records", more: true },
  { href: "/dashboard", label: "Buying & my pets", short: "Buying", icon: "overview", more: true },
  { href: "/seller/settings", label: "Settings", icon: "settings", more: true },
];

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return <SessionShell heading="Seller" role="seller" roleLabel="Seller" nav={nav}>{children}</SessionShell>;
}
