import Link from "next/link";
import AnimalAvatar from "@/components/media/AnimalAvatar";
import IdChip from "@/components/registry/IdChip";
import { animalCategoryEmoji } from "@/data/categories";
import { formatDate } from "@/lib/farm";
import { listVetPatients } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

/** Animals this vet has opened or treated. */
export default async function VetPatientsPage() {
  const session = await requireSession("vet");
  const patients = await listVetPatients(session);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">My patients</h1>
        <p className="mt-1 text-sm text-neutral-600">Animals you have treated or opened. Open one to see the full history.</p>
      </div>

      {patients.length === 0 ? (
        <p className="rounded-3xl bg-white p-10 text-center text-sm text-neutral-500 shadow-soft">No patients yet. <Link href="/vet/find" className="font-semibold text-primary-700 hover:underline">Find an animal by its ID</Link>.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {patients.map((a) => (
            <li key={a.id}>
              <Link href={`/vet/animals/${a.id}`} className="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-soft transition-shadow hover:shadow-lg">
                <AnimalAvatar photo={a.photo} emoji={animalCategoryEmoji(a.categoryId)} name={a.name} className="h-14 w-14 shrink-0 rounded-2xl bg-neutral-100 text-3xl" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-neutral-900">{a.name}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2"><IdChip id={a.id} /><span className="text-xs text-neutral-500">{a.owner}</span></span>
                  <span className="mt-1 block text-xs text-neutral-500">{a.lastVisit ? `Last visit ${formatDate(a.lastVisit)}` : "Opened, no visit recorded yet"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
