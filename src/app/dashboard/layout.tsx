import SessionShell from "@/components/dashboard/SessionShell";
import type { NavItem } from "@/components/dashboard/DashboardShell";
import { animalSections } from "@/lib/animal-nav";

const nav: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "overview" },
  { href: "/dashboard/my-animals", label: "My animals", short: "Animals", icon: "pets", also: ["/dashboard/my-pets", "/dashboard/my-farm", "/dashboard/add-animal"] },
  { href: "/dashboard/medical-records", label: "Medical records", short: "Records", icon: "records" },
  { href: "/dashboard/orders", label: "Orders", icon: "orders" },
  { href: "/vets/bookings", label: "Vet visits", short: "Vets", icon: "records" },
  { href: "/seller/dashboard", label: "Sell animals", short: "Sell", icon: "store" },
  { href: "/dashboard/settings", label: "Settings", icon: "settings" },
];

const context = animalSections("/dashboard/my-animals", { href: "/dashboard/my-animals", label: "Animals" });

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Sellers are buyers too, so both can open the buyer dashboard.
  return <SessionShell heading="Dashboard" role={["buyer", "seller"]} roleLabel="Animal owner" nav={nav} context={context}>{children}</SessionShell>;
}
