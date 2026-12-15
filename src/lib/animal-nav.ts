import type { NavContext } from "@/components/dashboard/DashboardShell";

/** The sections inside one animal's file. Vets and owners share them, under their own address prefix. */
export const animalSections = (prefix: string, back: { href: string; label: string }): NavContext => ({
  prefix,
  back: { ...back, icon: "search" },
  items: [
    { suffix: "", label: "Overview", icon: "overview" },
    { suffix: "/vaccines", label: "Vaccines", icon: "vaccine" },
    { suffix: "/records", label: "Medical records", short: "Records", icon: "records" },
  ],
});
