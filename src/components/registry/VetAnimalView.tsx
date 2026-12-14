"use client";

import { useEffect, useRef } from "react";
import AnimalFile from "@/components/registry/AnimalFile";
import { DEMO_VET } from "@/lib/registry";
import { useRegistryStore } from "@/store/registry";

/** Opening a file as a vet is recorded, so owners and admins can see who looked. */
export default function VetAnimalView({ animalId }: { animalId: string }) {
  const logAccess = useRegistryStore((s) => s.logAccess);
  const logged = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (logged.current === animalId) return;
    logged.current = animalId;
    logAccess(animalId, DEMO_VET.name);
  }, [animalId, logAccess]);

  return <AnimalFile animalId={animalId} viewer="vet" />;
}
