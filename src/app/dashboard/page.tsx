import Link from "next/link";
import { CalendarDays, CalendarPlus, PawPrint, Search, Settings, Stethoscope, Syringe, Package, ChevronRight } from "lucide-react";
import { Card, StatTile, StatusPill } from "@/components/dashboard/ui";
import OwnedAnimalsRows from "@/components/dashboard/OwnedAnimalsRows";
import { formatDate } from "@/lib/farm";
import { toOwnedAnimal } from "@/lib/animals";
import { getBuyerOrders } from "@/server/dal/orders";
import { listAppointments, listOwnedAnimals } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

const quickActions = [
  { href: "/dashboard/my-animals", label: "My animals", icon: PawPrint },
  { href: "/dashboard/medical-records", label: "Medical records", icon: Stethoscope },
  { href: "/marketplace", label: "Find an animal", icon: Search },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default async function DashboardPage() {
  const session = await requireSession("buyer", "seller");
  const [owned, orders, appointments] = await Promise.all([listOwnedAnimals(session), getBuyerOrders(session), listAppointments(session)]);

  const activeOrders = orders.filter((o) => o.status !== "Completed" && o.status !== "Declined" && o.status !== "Cancelled" && o.status !== "Expired");
  const next = appointments[0];
  const animals = owned.map(toOwnedAnimal);
  const dueVaccines = animals.filter((a) => a.status.type === "vaccination" && a.status.value !== "Up to date");
  const animalCount = animals.reduce((n, a) => n + a.quantity, 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary-600 text-white p-6 sm:p-8">
        <span aria-hidden className="absolute -right-4 -bottom-8 text-[9rem] leading-none opacity-20 select-none">🐾</span>
        <p className="text-primary-100 text-sm font-medium">Owner dashboard</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight">Welcome back, {session.name.split(" ")[0]} 👋</h1>
        {next ? (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm">
            <CalendarDays className="w-4 h-4" />
            Next: {next.title} for {next.animalName} on {formatDate(next.date)}, {next.time}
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
          {appointments.length === 0 ? (
            <p className="rounded-2xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">No upcoming appointments.</p>
          ) : (
          <ul className="space-y-3">
            {appointments.map((a) => (
              <li key={a.id} className="flex items-center gap-4 rounded-2xl bg-neutral-50 p-4">
                <span className="w-11 h-11 rounded-2xl bg-white shadow-soft flex items-center justify-center text-primary-600"><CalendarPlus className="w-5 h-5" /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{a.title} · {a.animalName}</p>
                  <p className="text-sm text-neutral-600">{formatDate(a.date)} at {a.time}{a.vet && ` · ${a.vet}`}</p>
                </div>
              </li>
            ))}
          </ul>
          )}
        </Card>

        <Card title="Active requests">
          <ul className="space-y-3">
            {activeOrders.map((o) => (
              <li key={o.id} className="flex items-center gap-4 rounded-2xl bg-neutral-50 p-4">
                <span className="text-3xl">{o.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{o.title} <span className="font-normal text-neutral-500">· {o.type}</span></p>
                  <p className="text-sm text-neutral-600">{o.seller}{o.payment?.state === "held" ? " · payment held" : ""}</p>
                </div>
                <StatusPill status={o.status} />
              </li>
            ))}
          </ul>
          <Link href="/dashboard/orders" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline">View all orders <ChevronRight className="w-4 h-4" /></Link>
        </Card>
      </div>

      <Card title="My animals">
        <OwnedAnimalsRows animals={animals} />
      </Card>
    </div>
  );
}
