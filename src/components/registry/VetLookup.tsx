"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { findAnimalAction } from "@/app/actions/registry";

const examples = ["EF-DOG-0201", "EF-PIG-0304", "EF-CHK-0103"];

const messages = {
  format: "Enter an ID in the format EF-DOG-0201.",
  "not-licensed": "Only a licensed veterinarian can open an animal's file.",
} as const;

/** Vets find an animal or group by its registry ID. The server checks the ID and records the lookup. */
export default function VetLookup() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = value.trim().toUpperCase();
    if (!/^EF-[A-Z]{3}-\d{4}$/.test(id)) {
      setError(messages.format);
      return;
    }
    startTransition(async () => {
      const result = await findAnimalAction(id);
      if (result.ok) {
        setError("");
        router.push(`/vet/animals/${result.id}`);
      } else {
        setError(result.reason === "not-found" ? `No animal found with the ID ${id}. Check the ID with the owner and try again.` : messages[result.reason]);
      }
    });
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
            placeholder="EF-DOG-0201"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "animal-id-error" : undefined}
            className="w-full rounded-2xl border border-neutral-200 py-3 pl-11 pr-4 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <button type="submit" disabled={pending} className="rounded-2xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">{pending ? "Opening…" : "Open file"}</button>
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
