import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AnimalFile from "@/components/registry/AnimalFile";
import { getAnimalFile } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

export default async function AdminAnimalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession("admin");
  const file = await getAnimalFile(session, id);
  if (!file) notFound();

  return (
    <>
      <Link href="/admin/animals" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Animals
      </Link>
      <AnimalFile file={file} viewer="admin" author={session.name} />
    </>
  );
}
