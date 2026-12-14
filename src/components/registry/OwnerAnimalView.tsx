"use client";

import Link from "next/link";
import AnimalFile from "@/components/registry/AnimalFile";
import { getRegistryAnimal } from "@/data/registry";
import { DEMO_OWNER, effectiveAnimal, type ReleaseMap } from "@/lib/registry";
import { useAdminStore } from "@/store/admin";

/** The owner's file for an animal. Only the current owner can open it, and they can add their own records. */
export default function OwnerAnimalView({ animalId }: { animalId: string }) {
  const escrow = useAdminStore((s) => s.escrow);
  const base = getRegistryAnimal(animalId);
  const releases: ReleaseMap = Object.fromEntries(Object.entries(escrow).map(([id, o]) => [id, o ? { at: o.at, by: o.by } : undefined]));

  if (!base || effectiveAnimal(base, releases).owner !== DEMO_OWNER) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center shadow-soft">
        <p className="text-lg font-bold">This animal is not in your account yet</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-600">After you receive an animal you bought and give the seller your confirmation code, it moves here with its full history.</p>
        <Link href="/dashboard/orders" className="mt-5 inline-block rounded-full bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Go to orders</Link>
      </div>
    );
  }

  return <AnimalFile animalId={animalId} viewer="owner" />;
}
