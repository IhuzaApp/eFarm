import Link from "next/link";
import { Search } from "lucide-react";
import { AnimalSection, type AnimalSectionName } from "@/components/registry/AnimalFile";
import { getAnimalFile } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

/** A section of an animal's file for a vet. A vet can read a file only after opening the animal by its ID, which is recorded. */
export default async function VetAnimalSection({ params, section }: { params: Promise<{ id: string }>; section: AnimalSectionName }) {
  const { id } = await params;
  const session = await requireSession("vet");
  const file = await getAnimalFile(session, id);

  if (!file) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center shadow-soft">
        <Search className="mx-auto h-8 w-8 text-neutral-300" aria-hidden />
        <p className="mt-3 text-lg font-bold">Open this animal by its ID first</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-600">A file opens after you look the animal up by its ID. Each lookup is recorded for the owner.</p>
        <Link href="/vet/find" className="mt-5 inline-block rounded-full bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Find an animal</Link>
      </div>
    );
  }

  return <AnimalSection file={file} viewer="vet" author={session.name} section={section} />;
}
