import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarPlus, Upload } from "lucide-react";
import { Card, StatusPill } from "@/components/dashboard/ui";
import ShareRecords from "@/components/dashboard/ShareRecords";
import RegistryLink from "@/components/registry/RegistryLink";
import { registryIdFor } from "@/data/registry";
import { allergies, appointments, medications, ownedPets, ownershipHistory, vaccinations, visits } from "@/data/dashboard";

export function generateStaticParams() {
  return ownedPets.map((p) => ({ id: p.id }));
}

export default function PetProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/dashboard/my-animals" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> My animals
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <PetProfile params={params} />
      </Suspense>
    </>
  );
}

async function PetProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pet = ownedPets.find((p) => p.id === id);
  if (!pet) notFound();

  const petVaccinations = vaccinations.filter((v) => v.petId === id);
  const petVisits = visits.filter((v) => v.petId === id);
  const petMeds = medications.filter((m) => m.petId === id);
  const petAppointments = appointments.filter((a) => a.petId === id);
  const history = ownershipHistory.filter((h) => h.petId === id);
  const petAllergies = allergies[id] ?? [];

  const details: [string, string][] = [
    ["Name", pet.name],
    ["Animal", pet.animal],
    ["Breed", pet.breed],
    ["Date of birth", pet.dob],
    ["Gender", pet.gender],
    ["Owner", "John Smith"],
    ["Location", pet.location],
    ["Microchip", pet.microchip],
  ];

  return (
    <div className="space-y-6">
      <div className={`rounded-[2rem] ${pet.tint} p-6 sm:p-8 flex flex-wrap items-center gap-6`}>
        <span className="w-28 h-28 rounded-3xl bg-white/70 flex items-center justify-center text-7xl">{pet.emoji}</span>
        <div className="flex-1 min-w-[12rem]">
          <h1 className="text-4xl font-extrabold tracking-tight">{pet.name}</h1>
          <p className="text-neutral-700">{pet.breed} · {pet.age}</p>
          <RegistryLink id={registryIdFor("owned-pet", pet.id)} />
          <div className="mt-3"><StatusPill status={pet.vaccinationStatus} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold shadow-soft hover:shadow-lift transition-shadow"><CalendarPlus className="w-4 h-4" /> Schedule</button>
          <button className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors"><Upload className="w-4 h-4" /> Upload document</button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Pet profile">
          <dl className="divide-y divide-neutral-100">
            {details.map(([k, v]) => (
              <div key={k} className="flex justify-between py-2.5 text-sm">
                <dt className="text-neutral-500">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card title="Ownership history">
          <ol className="space-y-4">
            {history.map((h) => (
              <li key={`${h.owner}-${h.from}`} className="flex gap-3">
                <span className="mt-1 w-3 h-3 rounded-full bg-primary-600 shrink-0" />
                <div>
                  <p className="font-semibold flex items-center gap-1">
                    {h.owner}
                    {h.verified && <BadgeCheck className="w-4 h-4 text-primary-600" aria-label="Verified transfer" />}
                  </p>
                  <p className="text-sm text-neutral-600">{h.from} → {h.to}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card title="Vaccinations">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-neutral-500"><th className="pb-3 font-medium">Vaccine</th><th className="pb-3 font-medium">Given</th><th className="pb-3 font-medium">Next due</th><th className="pb-3 font-medium">Vet</th><th className="pb-3 font-medium">Status</th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {petVaccinations.map((v) => (
                <tr key={v.id}><td className="py-3 font-semibold">{v.name}</td><td>{v.date}</td><td>{v.nextDue}</td><td>{v.vet}</td><td><StatusPill status={v.status} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Vet visits">
          <ul className="space-y-4">
            {petVisits.map((v) => (
              <li key={v.id}>
                <p className="font-semibold">{v.reason} <span className="font-normal text-neutral-500">· {v.date}</span></p>
                <p className="text-sm text-neutral-600">{v.vet}. {v.notes}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Medications, allergies & appointments">
          <h3 className="text-sm font-semibold text-neutral-500 mb-2">Medications</h3>
          {petMeds.length ? petMeds.map((m) => (
            <p key={m.id} className="text-sm mb-1"><strong>{m.name}</strong>, {m.dose}, {m.schedule} ({m.until})</p>
          )) : <p className="text-sm text-neutral-500">None</p>}
          <h3 className="text-sm font-semibold text-neutral-500 mt-4 mb-2">Allergies</h3>
          <p className="text-sm">{petAllergies.length ? petAllergies.join(", ") : "None recorded"}</p>
          <h3 className="text-sm font-semibold text-neutral-500 mt-4 mb-2">Upcoming</h3>
          {petAppointments.length ? petAppointments.map((a) => (
            <p key={a.id} className="text-sm mb-1">{a.title}: {a.date}, {a.time} with {a.vet}</p>
          )) : <p className="text-sm text-neutral-500">Nothing scheduled</p>}
        </Card>
      </div>

      <ShareRecords petName={pet.name} />
    </div>
  );
}
