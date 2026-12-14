import DashboardShell, { type NavItem } from "@/components/dashboard/DashboardShell";
import { owner } from "@/data/dashboard";

const nav: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "overview" },
  { href: "/dashboard/my-animals", label: "My animals", short: "Animals", icon: "pets", also: ["/dashboard/my-pets", "/dashboard/my-farm"] },
  { href: "/dashboard/medical-records", label: "Medical records", short: "Records", icon: "records" },
  { href: "/dashboard/orders", label: "Orders", icon: "orders" },
  { href: "/dashboard/settings", label: "Settings", icon: "settings" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell heading="Dashboard" role="Pet owner" name={owner.name} initials={owner.initials} nav={nav}>
      {children}
    </DashboardShell>
  );
}
