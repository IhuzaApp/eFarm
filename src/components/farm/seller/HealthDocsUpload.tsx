"use client";

import { useId, useState } from "react";
import { FileText, Plus, Trash2, Upload } from "lucide-react";
import { VerificationBadge } from "@/components/farm/badges";
import { formatDate, isFutureDate } from "@/lib/farm";
import type { DraftCertificate, DraftHealth, DraftVaccination } from "@/types/farm";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const input = "w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

interface Props {
  value: DraftHealth;
  onChange: (next: DraftHealth) => void;
}

export const emptyDraftHealth: DraftHealth = { vaccinations: [], certificates: [] };

/**
 * Collects vaccination records and certificate files. Everything submitted here is shown as
 * "Pending verification" and is never marked verified by the seller.
 */
export default function HealthDocsUpload({ value, onChange }: Props) {
  const uid = useId();
  const [vaccine, setVaccine] = useState("");
  const [date, setDate] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [vetName, setVetName] = useState("");
  const [clinic, setClinic] = useState("");
  const [scope, setScope] = useState<DraftVaccination["scope"]>("batch");
  const [vaxError, setVaxError] = useState("");
  const [certTitle, setCertTitle] = useState("");
  const [fileError, setFileError] = useState("");

  const addVaccination = () => {
    if (!vaccine.trim()) return setVaxError("Enter the vaccine name");
    if (!date) return setVaxError("Enter the vaccination date");
    if (isFutureDate(date)) return setVaxError("The vaccination date can't be in the future");
    if (nextDue && Date.parse(nextDue) <= Date.parse(date)) return setVaxError("The next date must be after the vaccination date");
    if (!vetName.trim()) return setVaxError("Enter the veterinarian's name");
    setVaxError("");
    const record: DraftVaccination = { id: `${uid}-v${value.vaccinations.length}-${Date.now()}`, vaccine: vaccine.trim(), date, nextDue: nextDue || undefined, vetName: vetName.trim(), clinic: clinic.trim() || undefined, scope };
    onChange({ ...value, vaccinations: [...value.vaccinations, record] });
    setVaccine(""); setDate(""); setNextDue(""); setVetName(""); setClinic("");
  };

  const addCertificate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!(file.type === "application/pdf" || file.type.startsWith("image/"))) return setFileError("Upload a PDF or an image.");
    if (file.size > MAX_FILE_BYTES) return setFileError("File must be under 5 MB.");
    setFileError("");
    const cert: DraftCertificate = { id: `${uid}-c${value.certificates.length}-${Date.now()}`, title: certTitle.trim() || file.name.replace(/\.[^.]+$/, ""), fileName: file.name };
    onChange({ ...value, certificates: [...value.certificates, cert] });
    setCertTitle("");
  };

  return (
    <div className="space-y-6">
      <p className="rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-sm">
        Records you add are submitted as <strong>Pending verification</strong>. They are shown to buyers as unverified until PetConnect or a licensed vet confirms them.
      </p>

      <fieldset className="rounded-2xl border border-neutral-200 p-4">
        <legend className="px-2 text-sm font-semibold">Add a vaccination record</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-neutral-600">Vaccine name<input value={vaccine} onChange={(e) => setVaccine(e.target.value)} className={`${input} mt-1`} placeholder="e.g. Newcastle disease" /></label>
          <label className="text-xs font-semibold text-neutral-600">Applies to
            <select value={scope} onChange={(e) => setScope(e.target.value as DraftVaccination["scope"])} className={`${input} mt-1`}>
              <option value="batch">Whole batch</option>
              <option value="animal">This animal only</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-neutral-600">Vaccination date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} /></label>
          <label className="text-xs font-semibold text-neutral-600">Next vaccination (if any)<input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} className={`${input} mt-1`} /></label>
          <label className="text-xs font-semibold text-neutral-600">Veterinarian<input value={vetName} onChange={(e) => setVetName(e.target.value)} className={`${input} mt-1`} placeholder="Name" /></label>
          <label className="text-xs font-semibold text-neutral-600">Clinic (optional)<input value={clinic} onChange={(e) => setClinic(e.target.value)} className={`${input} mt-1`} /></label>
        </div>
        {vaxError && <p role="alert" className="mt-2 text-sm text-rose-600">{vaxError}</p>}
        <button type="button" onClick={addVaccination} className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary-50 text-primary-700 px-4 py-2 text-sm font-semibold hover:bg-primary-100 transition-colors"><Plus className="w-4 h-4" aria-hidden /> Add vaccination</button>
      </fieldset>

      <fieldset className="rounded-2xl border border-neutral-200 p-4">
        <legend className="px-2 text-sm font-semibold">Upload a health certificate</legend>
        <label className="text-xs font-semibold text-neutral-600 block">Certificate title (optional)<input value={certTitle} onChange={(e) => setCertTitle(e.target.value)} className={`${input} mt-1`} placeholder="e.g. Veterinary health certificate" /></label>
        <label className="mt-3 cursor-pointer inline-flex items-center gap-2 rounded-full bg-primary-50 text-primary-700 px-4 py-2 text-sm font-semibold hover:bg-primary-100 transition-colors focus-within:ring-2 focus-within:ring-primary-500">
          <Upload className="w-4 h-4" aria-hidden /> Choose PDF or image
          <input type="file" accept="application/pdf,image/*" onChange={addCertificate} className="sr-only" />
        </label>
        <p className="mt-2 text-xs text-neutral-500">PDF or image, up to 5 MB. In this demo only the file name is kept.</p>
        {fileError && <p role="alert" className="mt-1 text-sm text-rose-600">{fileError}</p>}
      </fieldset>

      {(value.vaccinations.length > 0 || value.certificates.length > 0) && (
        <ul className="space-y-2" aria-label="Records ready to submit">
          {value.vaccinations.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-neutral-50 p-3 text-sm">
              <span><strong>{v.vaccine}</strong> · {formatDate(v.date)}{v.nextDue && ` · next ${formatDate(v.nextDue)}`} · {v.vetName} · {v.scope === "batch" ? "whole batch" : "this animal"}</span>
              <span className="flex items-center gap-2">
                <VerificationBadge status="pending" />
                <button type="button" aria-label={`Remove ${v.vaccine}`} onClick={() => onChange({ ...value, vaccinations: value.vaccinations.filter((x) => x.id !== v.id) })} className="w-8 h-8 rounded-full hover:bg-rose-100 text-rose-600 flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
              </span>
            </li>
          ))}
          {value.certificates.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-neutral-50 p-3 text-sm">
              <span className="flex items-center gap-2"><FileText className="w-4 h-4 text-neutral-400" aria-hidden /> <strong>{c.title}</strong> · {c.fileName}</span>
              <span className="flex items-center gap-2">
                <VerificationBadge status="pending" />
                <button type="button" aria-label={`Remove ${c.title}`} onClick={() => onChange({ ...value, certificates: value.certificates.filter((x) => x.id !== c.id) })} className="w-8 h-8 rounded-full hover:bg-rose-100 text-rose-600 flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
