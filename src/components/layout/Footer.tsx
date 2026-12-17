import Link from "next/link";
import { PawPrint } from "lucide-react";

const columns = [
  {
    title: "Marketplace",
    links: [
      { href: "/marketplace", label: "Browse animals" },
      { href: "/marketplace?type=adoption", label: "Adoptions" },
      { href: "/marketplace?type=purchase", label: "For sale" },
      { href: "/marketplace?type=upcoming", label: "Upcoming hatches & births" },
      { href: "/sell", label: "Become a seller" },
    ],
  },
  {
    title: "My account",
    links: [
      { href: "/dashboard/my-animals", label: "My animals" },
      { href: "/dashboard/medical-records", label: "Medical records" },
      { href: "/dashboard/orders", label: "Orders" },
      { href: "/dashboard/settings", label: "Settings" },
    ],
  },
  {
    title: "Veterinarians",
    links: [
      { href: "/vets", label: "Find a vet" },
      { href: "/vets/bookings", label: "My vet bookings" },
      { href: "/register?role=vet", label: "Join as a vet" },
    ],
  },
  {
    title: "Get started",
    links: [
      { href: "/register", label: "Create an account" },
      { href: "/login", label: "Sign in" },
      { href: "/sell", label: "Sell on eFarm" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mt-16 bg-neutral-900 text-neutral-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <div className="flex items-center gap-2 text-white">
            <span className="w-9 h-9 rounded-2xl bg-primary-600 flex items-center justify-center">
              <PawPrint className="w-5 h-5" />
            </span>
            <span className="font-bold text-xl">eFarm</span>
          </div>
          <p className="mt-4 text-sm text-neutral-400 leading-relaxed">
            Buy, adopt and care for pets and farm animals in Rwanda, with verified sellers, licensed vets and a lifetime health record for every animal.
          </p>
        </div>
        {columns.map((c) => (
          <div key={c.title}>
            <h3 className="text-white font-semibold mb-4">{c.title}</h3>
            <ul className="space-y-2 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-neutral-400 hover:text-primary-300 transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-neutral-800 py-6 text-center text-sm text-neutral-500">
        © 2026 eFarm. Prices are in Rwandan francs (RWF). Public listings show approximate locations only.
      </div>
    </footer>
  );
}
