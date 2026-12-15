import { notFound } from "next/navigation";
import { AnimalSection, type AnimalSectionName } from "@/components/registry/AnimalFile";
import { getAnimalFile } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

/** A section of an animal's file for its owner. Anyone else gets the same answer as for an animal that does not exist. */
export default async function OwnerAnimalSection({ params, section }: { params: Promise<{ id: string }>; section: AnimalSectionName }) {
  const { id } = await params;
  const session = await requireSession("buyer", "seller");
  const file = await getAnimalFile(session, id);
  if (!file) notFound();
  return <AnimalSection file={file} viewer="owner" author={session.name} section={section} />;
}
