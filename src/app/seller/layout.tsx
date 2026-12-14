import DashboardShell, { type NavItem } from "@/components/dashboard/DashboardShell";

const nav: NavItem[] = [
  { href: "/seller/dashboard", label: "Overview", icon: "store" },
  { href: "/seller/listings", label: "Listings", icon: "listings", also: ["/seller/farm"] },
  { href: "/seller/farm/orders", label: "Orders", icon: "orders" },
  { href: "/seller/wallet", label: "Wallet", icon: "wallet" },
  { href: "/seller/settings", label: "Settings", icon: "settings" },
];

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell heading="Seller" role="Verified seller" name="Happy Paws Breeder" initials="HP" nav={nav}>
      {children}
    </DashboardShell>
  );
}
