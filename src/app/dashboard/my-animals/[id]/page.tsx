import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import OwnerAnimalView from "@/components/registry/OwnerAnimalView";
import { getRegistryAnimal, registryAnimals } from "@/data/registry";
import { DEMO_OWNER } from "@/lib/registry";

export function generateStaticParams() {
  return registryAnimals.filter((a) => a.owner === DEMO_OWNER || a.source.type === "purchase").map((a) => ({ id: a.id }));
}

export default function MyAnimalFilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/dashboard/my-animals" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> My animals
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <File params={params} />
      </Suspense>
    </>
  );
}

async function File({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getRegistryAnimal(id)) notFound();
  return <OwnerAnimalView animalId={id} />;
}
