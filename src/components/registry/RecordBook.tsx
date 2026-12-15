"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Check, Plus } from "lucide-react";
import { addRecordAction, vaccineNamesAction } from "@/app/actions/registry";
import IdChip from "@/components/registry/IdChip";
import { formatDate } from "@/lib/farm";
import { MAX_INDIVIDUAL_YOUNG, procedureSuggestions, recordInputSchema, standardVaccines } from "@/lib/records";
import { cn } from "@/lib/utils";
import { addableRecordTypes, type AddableRecordType, type AnimalRecord, type RecordType, type RegisteredYoung, type YoungRegistration } from "@/types/registry";

export type Viewer = "admin" | "vet" | "owner";

const kindStyles: Record<RecordType, string> = {
  Treatment: "bg-rose-50 text-rose-700",
  Vaccination: "bg-emerald-50 text-emerald-700",
  "Check-up": "bg-sky-50 text-sky-700",
  Weight: "bg-amber-50 text-amber-700",
  Note: "bg-neutral-100 text-neutral-700",
  Ownership: "bg-violet-50 text-violet-700",
  Registered: "bg-neutral-100 text-neutral-700",
  Listed: "bg-neutral-100 text-neutral-700",
  Quantity: "bg-neutral-100 text-neutral-700",
  Medication: "bg-fuchsia-50 text-fuchsia-700",
  Offspring: "bg-teal-50 text-teal-700",
  Procedure: "bg-orange-50 text-orange-700",
};

const typeHelp: Record<AddableRecordType, string> = {
  Note: "Anything you want to keep.",
  Weight: "For example 31 kg.",
  Treatment: "What was treated and how.",
  Vaccination: "Choose the vaccine from the list or type a new one.",
  "Check-up": "What was checked and found.",
  Medication: "A medicine that was prescribed.",
  Offspring: "Young born, and how many of them died.",
  Procedure: "An operation or procedure, such as an amputation.",
};

const field = "w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

const sourceLabel = (r: AnimalRecord): string => {
  switch (r.source) {
    case "vet": return r.verification === "verified" ? `Entered by ${r.by}, licensed vet` : `Reported by ${r.by}`;
    case "owner": return `Added by ${r.by}`;
    case "seller": return `Seller record by ${r.by}`;
    default: return r.by;
  }
};

const today = () => new Date().toISOString().slice(0, 10);

interface Props {
  animalId: string;
  viewer: Viewer;
  records: AnimalRecord[];
  /** The signed-in person who will be named on a new record. */
  author: string;
  /** Which kinds the form offers. With one kind there is nothing to choose, so the picker is hidden. */
  kinds?: readonly AddableRecordType[];
  /** Whether to list the records under the form. */
  showHistory?: boolean;
  /** How this animal's young are registered, so an offspring record can register them in the same step. */
  young?: { mode: YoungRegistration; parentName: string };
}

/** The history of everything recorded about an animal, with a form for vets and owners to add to it. */
export default function RecordBook({ animalId, viewer, records, author, kinds = addableRecordTypes, showHistory = true, young }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [type, setType] = useState<AddableRecordType>(kinds[0]);
  const [registerYoung, setRegisterYoung] = useState(true);
  const [youngNames, setYoungNames] = useState<string[]>([]);
  const [registered, setRegistered] = useState<RegisteredYoung[]>([]);
  const [date, setDate] = useState("");
  const [details, setDetails] = useState("");
  const [vaccine, setVaccine] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [medication, setMedication] = useState("");
  const [dosage, setDosage] = useState("");
  const [born, setBorn] = useState("");
  const [died, setDied] = useState("0");
  const [procedure, setProcedure] = useState("");
  const [site, setSite] = useState("");
  const [vaccines, setVaccines] = useState<string[]>([...standardVaccines]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const canAdd = viewer === "vet" || viewer === "owner";

  // Names already used on the platform, so a vaccine given before does not have to be typed again.
  useEffect(() => {
    if (!canAdd) return;
    vaccineNamesAction().then((names) => names.length > 0 && setVaccines(names)).catch(() => undefined);
  }, [canAdd]);

  const clear = () => {
    setDetails(""); setVaccine(""); setNextDue(""); setMedication(""); setDosage(""); setBorn(""); setDied("0"); setProcedure(""); setSite(""); setYoungNames([]);
  };

  const aliveCount = Math.max(0, (born === "" ? 0 : Number(born)) - (died === "" ? 0 : Number(died)));
  const canRegister = type === "Offspring" && !!young && aliveCount > 0 && Number.isFinite(aliveCount);
  const wantsRegistration = canRegister && registerYoung;
  const setName = (i: number, value: string) => setYoungNames((names) => Object.assign([...names], { [i]: value }));

  const buildInput = () => {
    const extra = details.trim() || undefined;
    switch (type) {
      case "Vaccination": return { type, date, vaccine, nextDue, details: extra };
      case "Medication": return { type, date, medication, dosage: dosage || undefined, details: extra };
      case "Offspring": return {
        type, date, born: born === "" ? Number.NaN : Number(born), died: died === "" ? Number.NaN : Number(died), details: extra,
        registerYoung: wantsRegistration || undefined,
        youngNames: wantsRegistration ? Array.from({ length: young?.mode === "batch" ? 1 : aliveCount }, (_, i) => youngNames[i] ?? "") : undefined,
      };
      case "Procedure": return { type, date, procedure, site: site || undefined, details: extra };
      default: return { type, date, details };
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setRegistered([]);
    const parsed = recordInputSchema.safeParse(buildInput());
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the details");
    setError("");
    startTransition(async () => {
      const result = await addRecordAction(animalId, parsed.data);
      if (result.ok) {
        clear();
        setSaved(true);
        setRegistered(result.registered ?? []);
        router.refresh();
      } else {
        setError(result.reason === "invalid" ? result.message : "You can't add a record to this file.");
      }
    });
  };

  const label = "text-xs font-semibold text-neutral-600";
  const popular = vaccines.slice(0, 6);

  return (
    <div>
      {canAdd && (
        <form onSubmit={submit} noValidate className="mb-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
          <p className="text-sm font-semibold text-neutral-900">{viewer === "vet" ? "Add a record to this animal's file" : "Record something about this animal"}</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {viewer === "vet" ? `Saved as ${author}, licensed vet. The owner can see it.` : "Vaccinations, medicines, young born, procedures and more. Vets can see it when you share the animal's ID, and your entries show as not yet verified."}
          </p>
          <div className={cn("mt-3 grid gap-3", kinds.length > 1 && "sm:grid-cols-2")}>
            {kinds.length > 1 && (
              <label className={label}>Type
                <select value={type} onChange={(e) => { setType(e.target.value as AddableRecordType); setError(""); }} className={cn(field, "mt-1")}>
                  {kinds.map((k) => <option key={k}>{k}</option>)}
                </select>
              </label>
            )}
            <label className={cn(label, kinds.length === 1 && "sm:max-w-xs")}>Date
              <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={cn(field, "mt-1")} />
            </label>
          </div>
          <p className="mt-2 text-xs text-neutral-500">{typeHelp[type]}</p>

          <div className="mt-3 space-y-3">
            {type === "Vaccination" && (
              <>
                <label className={cn(label, "block")}>Vaccine
                  <input value={vaccine} onChange={(e) => setVaccine(e.target.value)} list="vaccine-names" placeholder="e.g. Rabies" maxLength={80} autoComplete="off" className={cn(field, "mt-1")} />
                  <datalist id="vaccine-names">{vaccines.map((v) => <option key={v} value={v} />)}</datalist>
                </label>
                <div className="flex flex-wrap gap-1.5" aria-label="Quick pick">
                  {popular.map((v) => (
                    <button key={v} type="button" onClick={() => setVaccine(v)} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", vaccine === v ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white hover:border-primary-300")}>{v}</button>
                  ))}
                </div>
                <label className={cn(label, "block sm:max-w-xs")}>Next dose due <span className="font-normal text-neutral-400">(optional)</span>
                  <input type="date" value={nextDue} min={date || undefined} onChange={(e) => setNextDue(e.target.value)} className={cn(field, "mt-1")} />
                </label>
              </>
            )}
            {type === "Medication" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={label}>Medicine
                  <input value={medication} onChange={(e) => setMedication(e.target.value)} placeholder="e.g. Amoxicillin" maxLength={80} className={cn(field, "mt-1")} />
                </label>
                <label className={label}>Dose and how long <span className="font-normal text-neutral-400">(optional)</span>
                  <input value={dosage} onChange={(e) => setDosage(e.target.value)} placeholder="250 mg twice a day for 7 days" maxLength={200} className={cn(field, "mt-1")} />
                </label>
              </div>
            )}
            {type === "Offspring" && (
              <>
                <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                  <label className={label}>Born
                    <input type="number" inputMode="numeric" min={0} value={born} onChange={(e) => setBorn(e.target.value)} className={cn(field, "mt-1")} />
                  </label>
                  <label className={label}>Died
                    <input type="number" inputMode="numeric" min={0} value={died} onChange={(e) => setDied(e.target.value)} className={cn(field, "mt-1")} />
                  </label>
                </div>
                {canRegister && young && (
                  <div className="rounded-xl border border-primary-200 bg-primary-50/60 p-3">
                    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                      <input type="checkbox" checked={registerYoung} onChange={(e) => setRegisterYoung(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary-600" />
                      <span>
                        <span className="font-semibold text-neutral-900">Register the {aliveCount} that {aliveCount === 1 ? "is" : "are"} alive</span>
                        <span className="block text-xs text-neutral-600">
                          {young.mode === "batch"
                            ? "They come as a batch, so the whole batch gets one ID that can be tracked, vaccinated and sold together."
                            : "Each one is registered as its own animal with its own ID, for the same owner. The eFarm support team verifies new registrations."}
                        </span>
                      </span>
                    </label>
                    {registerYoung && (young.mode === "batch" ? (
                      <label className={cn(label, "mt-3 block")}>Batch name <span className="font-normal text-neutral-400">(optional)</span>
                        <input value={youngNames[0] ?? ""} onChange={(e) => setName(0, e.target.value)} maxLength={60} placeholder={`Young of ${young.parentName} (${date || "date"})`} className={cn(field, "mt-1")} />
                      </label>
                    ) : aliveCount <= MAX_INDIVIDUAL_YOUNG ? (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {Array.from({ length: aliveCount }, (_, i) => (
                          <label key={i} className={label}>Name of young {i + 1} <span className="font-normal text-neutral-400">(optional)</span>
                            <input value={youngNames[i] ?? ""} onChange={(e) => setName(i, e.target.value)} maxLength={60} placeholder={`${young.parentName} young ${i + 1}`} className={cn(field, "mt-1")} />
                          </label>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs font-medium text-amber-800">That is too many to register one by one ({MAX_INDIVIDUAL_YOUNG} at most). Record the birth without registering.</p>
                    ))}
                  </div>
                )}
              </>
            )}
            {type === "Procedure" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={label}>Procedure
                    <input value={procedure} onChange={(e) => setProcedure(e.target.value)} list="procedure-names" placeholder="e.g. Amputation" maxLength={80} autoComplete="off" className={cn(field, "mt-1")} />
                    <datalist id="procedure-names">{procedureSuggestions.map((p) => <option key={p} value={p} />)}</datalist>
                  </label>
                  <label className={label}>Where on the body <span className="font-normal text-neutral-400">(optional)</span>
                    <input value={site} onChange={(e) => setSite(e.target.value)} placeholder="e.g. left hind leg" maxLength={100} className={cn(field, "mt-1")} />
                  </label>
                </div>
              </>
            )}
            <label className={cn(label, "block")}>{["Note", "Weight", "Treatment", "Check-up"].includes(type) ? "Details" : "Notes (optional)"}
              <input value={details} onChange={(e) => setDetails(e.target.value)} placeholder={type === "Weight" ? "e.g. 31 kg" : "What happened?"} maxLength={500} className={cn(field, "mt-1")} />
            </label>
          </div>

          {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-full bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 transition-colors disabled:opacity-60"><Plus className="h-4 w-4" aria-hidden /> {pending ? "Saving…" : "Add record"}</button>
            {saved && <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-primary-700"><Check className="h-4 w-4" aria-hidden /> Saved to the file</p>}
          </div>
          {registered.length > 0 && (
            <div role="status" className="mt-3 rounded-xl bg-white p-3 ring-1 ring-primary-200">
              <p className="text-sm font-semibold text-neutral-900">{registered.length === 1 ? "Registered" : `${registered.length} registered`}. Write these IDs down or find them under the animal&apos;s family.</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {registered.map((y) => (
                  <li key={y.id} className="flex items-center gap-2 rounded-lg bg-neutral-50 px-2.5 py-1.5 text-xs">
                    <IdChip id={y.id} /><span className="text-neutral-600">{y.name}</span>
                    {viewer === "owner" && <Link href={`/dashboard/my-animals/${y.id}`} className="font-semibold text-primary-700 hover:underline">Open</Link>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      )}

      {showHistory && (records.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">Nothing has been recorded yet.</p>
      ) : (
        <ol className="space-y-5">
          {records.map((r) => (
            <li key={r.id} className="flex gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-neutral-900" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", kindStyles[r.type])}>{r.type}</span>
                  <span className="text-xs text-neutral-500">{formatDate(r.date)}</span>
                  {r.verification === "verified" && <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified</span>}
                  {r.verification === "pending" && <span className="text-xs font-medium text-amber-700">Pending verification</span>}
                  {r.verification === "rejected" && <span className="text-xs font-medium text-rose-700">Rejected</span>}
                </div>
                <p className="mt-1 text-sm text-neutral-900">{r.summary}{r.nextDue && <span className="text-neutral-500"> · next due {formatDate(r.nextDue)}</span>}</p>
                <p className="text-xs text-neutral-500">{sourceLabel(r)}</p>
              </div>
            </li>
          ))}
        </ol>
      ))}
    </div>
  );
}
