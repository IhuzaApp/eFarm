import Link from "next/link";
import { Eye, ShieldAlert, Syringe } from "lucide-react";
import IdChip from "@/components/registry/IdChip";
import MediaPanel from "@/components/media/MediaPanel";
import RecordBook, { type Viewer } from "@/components/registry/RecordBook";
import SafetyFlagControl from "@/components/registry/SafetyFlag";
import { animalCategoryEmoji, getAnimalCategory } from "@/data/categories";
import { formatDateTime } from "@/lib/admin";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";
import { addableRecordTypes, type AddableRecordType, type AnimalFile as AnimalFileData, type AnimalRecord } from "@/types/registry";

const card = "rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm";

/** Owners and vets add documents. Admins only look. */
const canAddDocuments = (viewer: Viewer) => viewer === "owner" || viewer === "vet";

export type AnimalSectionName = "overview" | "vaccines" | "records";

/** Whether a next dose is already late or close, so an owner sees at a glance what needs doing. */
const doseState = (nextDue: string | undefined): "overdue" | "soon" | undefined => {
  if (!nextDue) return undefined;
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  return nextDue < today ? "overdue" : nextDue <= soon ? "soon" : undefined;
};

function VaccinationList({ records }: { records: AnimalRecord[] }) {
  const given = records.filter((r) => r.type === "Vaccination").sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className={card} aria-label="Vaccinations">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-neutral-900"><Syringe className="h-4 w-4 text-neutral-400" aria-hidden /> Vaccinations</h2>
      {given.length === 0 ? (
        <p className="text-sm text-neutral-500">No vaccinations recorded yet.</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {given.map((v) => {
            const state = doseState(v.nextDue);
            return (
              <li key={v.id}>
                <p className="font-medium text-neutral-900">{v.vaccine ?? v.summary}</p>
                <p className="text-xs text-neutral-500">
                  Given {formatDate(v.date)} · {v.verification === "verified" ? "Verified by a vet" : "Not yet verified"}
                </p>
                {v.nextDue && (
                  <p className={cn("text-xs", state === "overdue" ? "font-semibold text-rose-700" : state === "soon" ? "font-semibold text-amber-700" : "text-neutral-500")}>
                    Next due {formatDate(v.nextDue)}{state === "overdue" ? " (overdue)" : state === "soon" ? " (soon)" : ""}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The warning when a vet has flagged the animal, and the animal's name and ID. Shown at the top of every section. */
function AnimalHeader({ file }: { file: AnimalFileData }) {
  const lastVaccine = file.records.filter((r) => r.type === "Vaccination").sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <>
      {file.safety.flagged && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="text-sm">
            <p className="font-bold">Flagged as dangerous</p>
            <p>{file.safety.note}</p>
            <p className="mt-1 text-xs text-rose-800">
              Flagged{file.safety.by && ` by ${file.safety.by}`}{file.safety.on && ` on ${formatDate(file.safety.on)}`}.{" "}
              {lastVaccine ? `Last vaccination: ${lastVaccine.vaccine ?? lastVaccine.summary}, ${formatDate(lastVaccine.date)}.` : "No vaccination on record."}
            </p>
          </div>
        </div>
      )}

      <header className={cn(card, "flex flex-wrap items-center gap-4")}>
        {(() => {
          const cover = file.media.find((m) => m.kind === "animal_photo");
          // No photo yet: the animal's emoji stands in.
          return cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover.url} alt={`${file.name}`} className="h-16 w-16 rounded-2xl bg-neutral-100 object-cover" />
          ) : (
            <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-100 text-4xl">{animalCategoryEmoji(file.categoryId)}</span>
          );
        })()}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{file.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2"><IdChip id={file.id} /><span className="text-sm text-neutral-500">{file.breed}</span></div>
        </div>
      </header>
    </>
  );
}

/** Details, safety flag, certificates, quantity changes, ownership and who has looked. No records or vaccines: those have their own pages. */
function OverviewCards({ file, viewer }: { file: AnimalFileData; viewer: Viewer }) {
  const rows: [string, string][] = [
    ["Animal", `${getAnimalCategory(file.categoryId)?.name ?? "Animal"}, ${file.breed}`],
    ["Type", file.kind === "group" ? `Group of ${file.quantity.toLocaleString("en-US")}` : "Individual"],
    ["Owner", file.owner],
    ["Identification", file.identifier ? `${file.identifier.kind}: ${file.identifier.value}` : "None recorded"],
    ["Registered", formatDate(file.registeredOn)],
    ["Status", file.status],
    ["Verification", file.verification],
  ];

  return (
    <>
      <section className={card} aria-label="Photos">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Photos</h2>
        <MediaPanel show={["animal_photo"]} items={file.media} target={file.id} canAdd={viewer === "owner" ? ["animal_photo"] : []} emptyText="No photos yet. The animal's emoji is shown until one is added." />
      </section>

      <section className={card} aria-label="Details">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Details</h2>
        <dl className="divide-y divide-neutral-100">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5 text-sm">
              <dt className="text-neutral-500">{k}</dt>
              <dd className="break-words font-medium text-neutral-900">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {viewer === "vet" && <SafetyFlagControl animalId={file.id} safety={file.safety} />}

      {(file.parent || file.young.length > 0) && (
        <section className={card} aria-label="Family">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Family</h2>
          {file.parent && (
            <p className="mb-3 flex flex-wrap items-center gap-2 text-sm text-neutral-700">Born to <span className="font-medium text-neutral-900">{file.parent.name}</span><IdChip id={file.parent.id} /></p>
          )}
          {file.young.length > 0 && (
            <>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Young registered</p>
              <ul className="space-y-2 text-sm">
                {file.young.map((y) => (
                  <li key={y.id} className="flex flex-wrap items-center gap-2">
                    <IdChip id={y.id} />
                    <span className="font-medium text-neutral-900">{y.name}</span>
                    {y.kind === "group" && <span className="text-xs text-neutral-500">batch of {y.quantity.toLocaleString("en-US")}</span>}
                    {viewer === "owner" && <Link href={`/dashboard/my-animals/${y.id}`} className="text-xs font-semibold text-primary-700 hover:underline">Open</Link>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <section className={card} aria-label="Health certificates">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Health certificates</h2>
        {file.certificates.length === 0 ? (
          <p className="text-sm text-neutral-500">No certificates on file.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {file.certificates.map((c) => (
              <li key={c.id}>
                <p className="font-medium text-neutral-900">{c.title}</p>
                <p className="text-xs text-neutral-500">{c.issuedBy} · {formatDate(c.issuedOn)} · {c.verification === "verified" ? "Verified" : "Not yet verified"}</p>
              </li>
            ))}
          </ul>
        )}
        <MediaPanel className="mt-4" show={["certificate"]} items={file.media} target={file.id} canAdd={canAddDocuments(viewer) ? ["certificate"] : []} emptyText="No certificate files uploaded." />
      </section>

      {file.kind === "group" && file.quantityChanges.length > 0 && (
        <section className={card} aria-label="Quantity changes">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Quantity changes</h2>
          <ul className="space-y-3 text-sm">
            {file.quantityChanges.map((q) => (
              <li key={q.id} className="flex items-start justify-between gap-3">
                <div><p className="font-medium text-neutral-900">{q.reason}</p><p className="text-xs text-neutral-500">{formatDate(q.date)}{q.note && ` · ${q.note}`}</p></div>
                <span className={cn("font-bold", q.change > 0 ? "text-emerald-700" : "text-rose-700")}>{q.change > 0 ? "+" : ""}{q.change}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {file.ownership && file.ownership.length > 0 && (
        <section className={card} aria-label="Ownership history">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Ownership history</h2>
          <ul className="space-y-3 text-sm">
            {file.ownership.map((o) => (
              <li key={o.id}>
                <p className="font-medium text-neutral-900">{o.from} to {o.to}</p>
                <p className="text-xs text-neutral-500">{formatDate(o.at.slice(0, 10))}{o.quantity > 1 && ` · ${o.quantity.toLocaleString("en-US")} animals`}{o.verified ? " · Verified transfer" : ""}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {viewer !== "vet" && file.accessLog && (
        <section className={card} aria-label="Who has looked at this file">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-neutral-900"><Eye className="h-4 w-4 text-neutral-400" aria-hidden /> Who has looked at this file</h2>
          {file.accessLog.length === 0 ? (
            <p className="text-sm text-neutral-500">No one has looked up this file yet. Every lookup by a vet is recorded here.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {file.accessLog.map((v) => <li key={v.id}><span className="font-medium text-neutral-900">{v.by}</span> <span className="text-neutral-500">· {formatDateTime(v.at)}</span></li>)}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

const withoutVaccination = addableRecordTypes.filter((k) => k !== "Vaccination") as AddableRecordType[];

/** One section of an animal's file: its overview, its vaccines, or its medical records. */
export function AnimalSection({ file, viewer, author, section }: { file: AnimalFileData; viewer: Viewer; author: string; section: AnimalSectionName }) {
  const canAdd = viewer === "vet" || viewer === "owner";

  return (
    <div className="space-y-6">
      <AnimalHeader file={file} />

      {section === "overview" && <div className="grid items-start gap-6 lg:grid-cols-2"><OverviewCards file={file} viewer={viewer} /></div>}

      {section === "vaccines" && (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="space-y-6">
            <VaccinationList records={file.records} />
            <section className={card} aria-label="Vaccination cards">
              <h2 className="mb-3 text-sm font-semibold text-neutral-900">Vaccination cards</h2>
              <MediaPanel show={["vaccination_card"]} items={file.media} target={file.id} canAdd={canAddDocuments(viewer) ? ["vaccination_card"] : []} emptyText="No vaccination card uploaded." />
            </section>
          </div>
          {canAdd && (
            <section className={cn(card, "lg:col-span-2")} aria-label="Add a vaccination">
              <h2 className="mb-4 text-sm font-semibold text-neutral-900">Add a vaccination</h2>
              <RecordBook animalId={file.id} viewer={viewer} records={[]} author={author} kinds={["Vaccination"]} showHistory={false} />
            </section>
          )}
        </div>
      )}

      {section === "records" && (
        <section className={card} aria-label="Medical records">
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Medical records</h2>
          <RecordBook animalId={file.id} viewer={viewer} records={file.records} author={author} kinds={withoutVaccination} young={{ mode: file.youngMode, parentName: file.name }} />
          {canAdd && <p className="mt-4 text-xs text-neutral-500">Vaccinations are added from the Vaccines section, and they appear in this history too.</p>}
        </section>
      )}

      {section === "records" && (
        <section className={card} aria-label="Medical documents">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Medical documents</h2>
          <MediaPanel show={["medical_document"]} items={file.media} target={file.id} canAdd={canAdd ? ["medical_document"] : []} emptyText="No scans or documents uploaded, such as lab results or X-rays." />
        </section>
      )}
    </div>
  );
}

/** The whole file on one page. Used by the admin console, which has no sections of its own. */
export default function AnimalFile({ file, viewer, author }: { file: AnimalFileData; viewer: Viewer; author: string }) {
  return (
    <div className="space-y-6">
      <AnimalHeader file={file} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <OverviewCards file={file} viewer={viewer} />
          <VaccinationList records={file.records} />
          <section className={card} aria-label="Vaccination cards and documents">
            <h2 className="mb-3 text-sm font-semibold text-neutral-900">Vaccination cards and documents</h2>
            <MediaPanel show={["vaccination_card", "medical_document"]} items={file.media} emptyText="No cards or documents uploaded." />
          </section>
        </div>
        <section className={cn(card, "lg:col-span-2")} aria-label="Records">
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Records</h2>
          <RecordBook animalId={file.id} viewer={viewer} records={file.records} author={author} />
        </section>
      </div>
    </div>
  );
}
