import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AnimalFile from "@/components/registry/AnimalFile";
import { getRegistryAnimal, registryAnimals } from "@/data/registry";

export function generateStaticParams() {
  return registryAnimals.map((a) => ({ id: a.id }));
}

export default function AdminAnimalPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/admin/animals" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Animals
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-200" />}>
        <Animal params={params} />
      </Suspense>
    </>
  );
}

async function Animal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getRegistryAnimal(id)) notFound();
  return <AnimalFile animalId={id} viewer="admin" />;
}
