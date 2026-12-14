"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { getRegistryAnimal, REGISTRY_ID_PATTERN } from "@/data/registry";

const examples = ["PC-DOG-0201", "PC-PIG-0304", "PC-CHK-0103"];

/** Vets find an animal or group by its registry ID. */
export default function VetLookup() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = value.trim().toUpperCase();
    if (!REGISTRY_ID_PATTERN.test(id)) {
      setError("Enter an ID in the format PC-DOG-0201.");
      return;
    }
    if (!getRegistryAnimal(id)) {
      setError(`No animal found with the ID ${id}. Check the ID with the owner and try again.`);
      return;
    }
    setError("");
    router.push(`/vet/animals/${id}`);
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-white p-6 shadow-soft">
      <label htmlFor="animal-id" className="text-sm font-semibold text-neutral-900">Animal ID</label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input
            id="animal-id"
            value={value}
            onChange={(e) => { setValue(e.target.value); setError(""); }}
            placeholder="PC-DOG-0201"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "animal-id-error" : undefined}
            className="w-full rounded-2xl border border-neutral-200 py-3 pl-11 pr-4 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <button type="submit" className="rounded-2xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700">Open file</button>
      </div>
      {error && <p id="animal-id-error" role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
      <p className="mt-4 text-xs text-neutral-500">
        Sample IDs for this demo:{" "}
        {examples.map((id) => (
          <button key={id} type="button" onClick={() => { setValue(id); setError(""); }} className="mr-2 font-mono font-semibold text-primary-700 hover:underline">{id}</button>
        ))}
      </p>
    </form>
  );
}
