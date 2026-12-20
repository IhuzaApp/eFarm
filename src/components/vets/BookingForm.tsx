"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Clock } from "lucide-react";
import { createBookingAction } from "@/app/actions/vets";
import PlaceInput from "@/components/ui/PlaceInput";
import { MAX_VISIT_HOURS, bookingSchema, slotProblem, specialties, specialtyLabel, type VetListing } from "@/lib/vets";
import { cn, formatMoney } from "@/lib/utils";

const times = Array.from({ length: 29 }, (_, i) => {
  const minutes = 6 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
});

const field = "mt-1 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

/** A customer picks a service, a day and a window of at most four hours, and says where to come. Payment comes next. */
export default function BookingForm({ vet, minDate, maxDate, minLeadHours }: { vet: VetListing; minDate: string; maxDate: string; minLeadHours: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | undefined>();

  const [serviceId, setServiceId] = useState(vet.services[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [hours, setHours] = useState(2);
  const [animalType, setAnimalType] = useState<string>(vet.specialties[0] ?? "pets");
  const [animalsCount, setAnimalsCount] = useState(1);
  const [animalId, setAnimalId] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [urgent, setUrgent] = useState(false);

  const service = vet.services.find((s) => s.id === serviceId);
  const kinds = vet.specialties.length ? specialties.filter((s) => vet.specialties.includes(s.key)) : specialties;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = bookingSchema.safeParse({ vetId: vet.id, serviceId, date, time, hours, animalType, animalsCount, animalId, location, phone, details, urgent });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    const problem = slotProblem(parsed.data.date, parsed.data.time, minLeadHours);
    if (problem) return setError(problem);

    setError(undefined);
    startTransition(async () => {
      const result = await createBookingAction(parsed.data);
      if (result.ok) router.push(`/vets/bookings?new=${result.number}`);
      else setError(result.error);
    });
  };

  if (vet.services.length === 0) {
    return <p className="rounded-3xl bg-white p-6 text-sm text-neutral-600 shadow-soft">This vet has not listed any services yet.</p>;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
      <h2 className="text-lg font-bold">Book a visit</h2>

      <fieldset>
        <legend className="text-sm font-semibold">Service</legend>
        <div className="mt-2 grid gap-2">
          {vet.services.map((s) => (
            <label key={s.id} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5", serviceId === s.id ? "border-primary-500 bg-primary-50" : "border-neutral-200")}>
              <input type="radio" name="service" value={s.id} checked={serviceId === s.id} onChange={() => { setServiceId(s.id); setHours(Math.min(MAX_VISIT_HOURS, Math.max(1, Math.ceil(s.durationMinutes / 60)))); }} className="mt-1 accent-primary-600" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{s.name}</span>
                {s.description && <span className="block text-xs text-neutral-600">{s.description}</span>}
              </span>
              <span className="shrink-0 font-bold text-primary-700">{formatMoney(s.fee)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-semibold sm:col-span-1">Day
          <input type="date" value={date} min={minDate} max={maxDate} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        <label className="text-sm font-semibold">Arrive from
          <select value={time} onChange={(e) => setTime(e.target.value)} className={field}>{times.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label className="text-sm font-semibold">I can wait up to
          <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className={field}>
            {Array.from({ length: MAX_VISIT_HOURS }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{h} {h === 1 ? "hour" : "hours"}</option>)}
          </select>
        </label>
      </div>
      <p className="-mt-3 flex items-center gap-1.5 text-xs text-neutral-500"><Clock className="h-3.5 w-3.5" aria-hidden /> The vet arrives within this window, at most {MAX_VISIT_HOURS} hours. Times are Kigali time.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Animals to treat
          <select value={animalType} onChange={(e) => setAnimalType(e.target.value)} className={field}>
            {kinds.map((k) => <option key={k.key} value={k.key}>{specialtyLabel(k.key)}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">How many
          <input type="number" inputMode="numeric" min={1} value={animalsCount} onChange={(e) => setAnimalsCount(Number(e.target.value))} className={field} />
        </label>
      </div>

      <label className="block text-sm font-semibold">Animal ID <span className="font-normal text-neutral-500">(optional, if registered)</span>
        <input value={animalId} onChange={(e) => setAnimalId(e.target.value.toUpperCase())} placeholder="EF-DOG-0201" maxLength={11} autoComplete="off" className={cn(field, "font-mono")} />
        <span className="mt-1 block text-xs font-normal text-neutral-500">The vet can then see this animal&apos;s history. Only an ID registered to your account works.</span>
      </label>

      <div className="block text-sm font-semibold">
        <label htmlFor="visit-location">Where should the vet come?</label>
        <PlaceInput id="visit-location" value={location} onChange={setLocation} placeholder="Search a village, street or landmark" className={field} />
      </div>
      <label className="block text-sm font-semibold">Phone number
        <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+250 788 000 000" autoComplete="tel" className={field} />
      </label>
      <label className="block text-sm font-semibold">What is wrong? <span className="font-normal text-neutral-500">(optional)</span>
        <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={1000} className={field} />
      </label>

      <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5", urgent ? "border-rose-300 bg-rose-50" : "border-neutral-200")}>
        <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="mt-1 h-4 w-4 accent-rose-600" />
        <span className="text-sm"><span className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden /> This is urgent</span>
          <span className="block text-xs text-neutral-600">Urgent requests are shown first to the vet. For an emergency, also call the vet.</span></span>
      </label>

      {error && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}

      <div className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-4">
        <div><p className="text-xs text-neutral-500">Visit fee</p><p className="text-2xl font-extrabold">{formatMoney(service?.fee ?? 0)}</p></div>
        <button type="submit" disabled={pending} className="rounded-full bg-primary-600 px-7 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
          {pending ? "Saving…" : "Continue to payment"}
        </button>
      </div>
    </form>
  );
}
