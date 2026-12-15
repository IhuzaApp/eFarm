"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addVetServiceAction, saveVetProfileAction, setVetServiceActiveAction } from "@/app/actions/vets";
import { specialties, type OwnVetProfile } from "@/lib/vets";
import { cn, formatMoney } from "@/lib/utils";

const field = "mt-1 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function ServicesEditor({ profile }: { profile: OwnVetProfile }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState<string[]>(profile.specialties);
  const [about, setAbout] = useState(profile.about);
  const [profileMessage, setProfileMessage] = useState<{ ok: boolean; text: string } | undefined>();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fee, setFee] = useState("");
  const [minutes, setMinutes] = useState(60);
  const [serviceError, setServiceError] = useState<string | undefined>();

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const error = await saveVetProfileAction({ specialties: picked, about });
      setProfileMessage(error ? { ok: false, text: error } : { ok: true, text: "Saved." });
      router.refresh();
    });
  };

  const addService = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const error = await addVetServiceAction({ name, description, fee: fee === "" ? Number.NaN : Number(fee), durationMinutes: minutes });
      setServiceError(error ?? undefined);
      if (!error) { setName(""); setDescription(""); setFee(""); router.refresh(); }
    });
  };

  const toggle = (id: string, active: boolean) =>
    startTransition(async () => {
      await setVetServiceActiveAction(id, active);
      router.refresh();
    });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="space-y-4 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
        <h2 className="text-lg font-bold">Your speciality</h2>
        <p className="text-sm text-neutral-600">Customers filter vets by the animals they treat. Pick every kind you work with.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {specialties.map((s) => (
            <label key={s.key} className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border p-3", picked.includes(s.key) ? "border-primary-500 bg-primary-50" : "border-neutral-200")}>
              <input type="checkbox" checked={picked.includes(s.key)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.key] : picked.filter((k) => k !== s.key))} className="h-4 w-4 accent-primary-600" />
              <span className="text-sm"><span className="block font-semibold">{s.label}</span><span className="block text-xs text-neutral-500">{s.hint}</span></span>
            </label>
          ))}
        </div>
        <label className="block text-sm font-semibold">About you <span className="font-normal text-neutral-500">(optional)</span>
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={3} maxLength={600} className={field} />
        </label>
        {profileMessage && <p role="status" className={cn("text-sm font-medium", profileMessage.ok ? "text-primary-700" : "text-rose-700")}>{profileMessage.text}</p>}
        <button type="submit" disabled={pending} className="rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">Save speciality</button>
      </form>

      <div className="space-y-6">
        <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-6">
          <h2 className="text-lg font-bold">Your services and fees</h2>
          {profile.services.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-500">No services yet. Add your first one below, for example a consultation.</p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-100">
              {profile.services.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <div className={cn("min-w-0 flex-1", !s.active && "opacity-50")}>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-xs text-neutral-500">{s.durationMinutes} min{s.description && ` · ${s.description}`}</p>
                  </div>
                  <p className="font-bold">{formatMoney(s.fee)}</p>
                  <button type="button" onClick={() => toggle(s.id, !s.active)} disabled={pending} className="rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold hover:border-primary-300 disabled:opacity-60">{s.active ? "Hide" : "Show"}</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <form onSubmit={addService} noValidate className="space-y-3 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
          <h2 className="text-lg font-bold">Add a service</h2>
          <label className="block text-sm font-semibold">Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Consultation" className={field} /></label>
          <label className="block text-sm font-semibold">Description <span className="font-normal text-neutral-500">(optional)</span><input value={description} onChange={(e) => setDescription(e.target.value)} className={field} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-semibold">Fee<input type="number" inputMode="decimal" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} className={field} /></label>
            <label className="block text-sm font-semibold">Usual length
              <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={field}>
                {[30, 60, 90, 120, 180, 240].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </label>
          </div>
          {serviceError && <p role="alert" className="text-sm font-medium text-rose-700">{serviceError}</p>}
          <button type="submit" disabled={pending} className="rounded-full bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">Add service</button>
        </form>
      </div>
    </div>
  );
}
