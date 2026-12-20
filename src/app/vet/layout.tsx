import SessionShell from "@/components/dashboard/SessionShell";
import type { NavItem } from "@/components/dashboard/DashboardShell";
import { animalSections } from "@/lib/animal-nav";

const nav: NavItem[] = [
  { href: "/vet", label: "Bookings", icon: "calendar" },
  { href: "/vet/wallet", label: "Wallet", icon: "wallet", more: true },
  { href: "/vet/find", label: "Find an animal", short: "Find", icon: "search", also: ["/vet/animals"] },
  { href: "/vet/patients", label: "My patients", short: "Patients", icon: "pets" },
  { href: "/vet/services", label: "Services", icon: "listings", more: true },
  { href: "/vet/settings", label: "Settings", icon: "settings", more: true },
];

const context = animalSections("/vet/animals", { href: "/vet/find", label: "Find" });

export default function VetLayout({ children }: { children: React.ReactNode }) {
  return <SessionShell heading="Veterinarian portal" role="vet" roleLabel="Veterinarian" nav={nav} context={context}>{children}</SessionShell>;
}
