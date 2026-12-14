import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import VetAnimalView from "@/components/registry/VetAnimalView";
import { getRegistryAnimal, registryAnimals } from "@/data/registry";

export function generateStaticParams() {
  return registryAnimals.map((a) => ({ id: a.id }));
}

export default function VetAnimalPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/vet" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Find an animal
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-neutral-100" />}>
        <Animal params={params} />
      </Suspense>
    </>
  );
}

async function Animal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getRegistryAnimal(id)) notFound();
  return <VetAnimalView animalId={id} />;
}
