import DashboardShell, { type NavItem } from "@/components/dashboard/DashboardShell";
import { DEMO_VET } from "@/lib/registry";

const nav: NavItem[] = [
  { href: "/vet", label: "Find an animal", short: "Find", icon: "search", also: ["/vet/animals"] },
  { href: "/vet/patients", label: "My patients", short: "Patients", icon: "pets" },
];

export default function VetLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell heading="Veterinarian portal" role={`Veterinarian · ${DEMO_VET.licence}`} name={DEMO_VET.name} initials="DU" nav={nav}>
      {children}
    </DashboardShell>
  );
}
