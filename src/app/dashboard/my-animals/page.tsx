import Link from "next/link";
import { PageHeader } from "@/components/dashboard/ui";
import OwnedAnimalsGrid from "@/components/dashboard/OwnedAnimalsGrid";
import { toOwnedAnimal } from "@/lib/animals";
import { listOwnedAnimals } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

export default async function MyAnimalsPage() {
  const session = await requireSession("buyer", "seller");
  const animals = (await listOwnedAnimals(session)).map(toOwnedAnimal);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My animals"
        subtitle="Profiles, health records and history for every animal you own. Each has a permanent ID that a vet can use to find it."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/add-animal" className="rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Register an animal</Link>
            <Link href="/marketplace" className="rounded-full border border-neutral-200 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50 transition-colors">Find another animal</Link>
          </div>
        }
      />
      <OwnedAnimalsGrid animals={animals} />
    </div>
  );
}
