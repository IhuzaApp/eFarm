import Link from "next/link";
import { PageHeader } from "@/components/dashboard/ui";
import OwnedAnimalsGrid from "@/components/dashboard/OwnedAnimalsGrid";
import { SampleDataNote } from "@/components/farm/badges";
import { getOwnedAnimals } from "@/lib/animals";

export default function MyAnimalsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My animals"
        subtitle="Profiles, health records and history for every animal you own. Each has a permanent ID that a vet can use to find it."
        action={<Link href="/marketplace" className="rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Find another animal</Link>}
      />
      <SampleDataNote>Sample data. Open an animal to see its records, ownership history and, for batches, quantity changes.</SampleDataNote>
      <OwnedAnimalsGrid base={getOwnedAnimals()} />
    </div>
  );
}
