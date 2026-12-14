import Link from "next/link";
import { CalendarDays, CalendarPlus, PawPrint, Search, Settings, Stethoscope, Syringe, Package, ChevronRight } from "lucide-react";
import { Card, StatTile, StatusPill } from "@/components/dashboard/ui";
import { appointments, orders, ownedPets, owner, vaccinations } from "@/data/dashboard";
import OwnedAnimalsRows from "@/components/dashboard/OwnedAnimalsRows";
import { getOwnedAnimals } from "@/lib/animals";

const quickActions = [
  { href: "/dashboard/my-animals", label: "My animals", icon: PawPrint },
  { href: "/dashboard/medical-records", label: "Medical records", icon: Stethoscope },
  { href: "/marketplace", label: "Find an animal", icon: Search },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default function DashboardPage() {
  const activeOrders = orders.filter((o) => o.status !== "Completed" && o.status !== "Declined");
  const dueVaccines = vaccinations.filter((v) => v.status !== "Up to date");
  const next = appointments[0];
  const nextPet = ownedPets.find((p) => p.id === next?.petId);
  const animals = getOwnedAnimals();
  const animalCount = animals.reduce((n, a) => n + a.quantity, 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary-600 text-white p-6 sm:p-8">
        <span aria-hidden className="absolute -right-4 -bottom-8 text-[9rem] leading-none opacity-20 select-none">🐾</span>
        <p className="text-primary-100 text-sm font-medium">Pet owner dashboard</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight">Welcome back, {owner.name.split(" ")[0]} 👋</h1>
        {next ? (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm">
            <CalendarDays className="w-4 h-4" />
            Next: {next.title} for {nextPet?.name} on {next.date}, {next.time}
          </p>
        ) : (
          <p className="mt-3 text-primary-50">No upcoming appointments.</p>
        )}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="rounded-2xl bg-white/15 hover:bg-white/25 transition-colors px-4 py-3 flex items-center gap-2 text-sm font-semibold">
              <Icon className="w-5 h-5 shrink-0" /> {label}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="My animals" value={animalCount.toLocaleString("en-US")} tint="bg-primary-100" icon={PawPrint} />
        <StatTile label="Upcoming appointments" value={appointments.length} tint="bg-accent-100" icon={CalendarDays} />
        <StatTile label="Vaccinations due soon" value={dueVaccines.length} tint="bg-amber-100" icon={Syringe} />
        <StatTile label="Active requests" value={activeOrders.length} tint="bg-sky-100" icon={Package} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Reminders & appointments">
          <ul className="space-y-3">
            {appointments.map((a) => {
              const pet = ownedPets.find((p) => p.id === a.petId);
              return (
                <li key={a.id} className="flex items-center gap-4 rounded-2xl bg-neutral-50 p-4">
                  <span className="w-11 h-11 rounded-2xl bg-white shadow-soft flex items-center justify-center text-primary-600"><CalendarPlus className="w-5 h-5" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{a.title} · {pet?.name}</p>
                    <p className="text-sm text-neutral-600">{a.date} at {a.time} · {a.vet}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="Active requests">
          <ul className="space-y-3">
            {activeOrders.map((o) => (
              <li key={o.id} className="flex items-center gap-4 rounded-2xl bg-neutral-50 p-4">
                <span className="text-3xl">{o.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{o.petName} <span className="font-normal text-neutral-500">· {o.type}</span></p>
                  <p className="text-sm text-neutral-600">{o.seller}</p>
                </div>
                <StatusPill status={o.status} />
              </li>
            ))}
          </ul>
          <Link href="/dashboard/orders" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline">View all orders <ChevronRight className="w-4 h-4" /></Link>
        </Card>
      </div>

      <Card title="My animals">
        <OwnedAnimalsRows base={animals} />
      </Card>
    </div>
  );
}
