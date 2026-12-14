import { FileText, ShieldAlert, Tag } from "lucide-react";
import { VerificationBadge } from "@/components/farm/badges";
import { formatDate, healthSummary } from "@/lib/farm";
import type { HealthProfile } from "@/types/farm";

/** Read-only view of individual or batch-level health records. Callers provide the surrounding card. */
export default function HealthRecordsView({ profile }: { profile: HealthProfile }) {
  const summary = healthSummary(profile);
  const { identification: id } = profile;
  const empty = summary.total === 0 && profile.treatments.length === 0;

  return (
    <div className="space-y-6">
      <p className="inline-flex items-center gap-2 rounded-full bg-primary-50 text-primary-700 px-4 py-1.5 text-sm font-semibold">
        <Tag className="w-4 h-4" aria-hidden /> {id.kind === "batch" ? "Batch ID" : "Animal tag"}: {id.value}
      </p>

      {summary.hasUnverified && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-sm">
          <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
          <span>Records are submitted by the seller. Only records marked <strong>Verified</strong> have been checked by PetConnect or a licensed vet.</span>
        </p>
      )}

      {empty && <p className="text-sm text-neutral-500">No health records have been added yet.</p>}

      {profile.vaccinations.length > 0 && (
        <section>
          <h3 className="font-semibold mb-3">Vaccinations</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-500">
                  <th className="pb-2 pr-4 font-medium">Vaccine</th>
                  <th className="pb-2 pr-4 font-medium">Date</th>
                  <th className="pb-2 pr-4 font-medium">Next due</th>
                  <th className="pb-2 pr-4 font-medium">Veterinarian</th>
                  <th className="pb-2 pr-4 font-medium">Covers</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {profile.vaccinations.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 pr-4 font-semibold">{v.vaccine}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{formatDate(v.date)}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{v.nextDue ? formatDate(v.nextDue) : "n/a"}</td>
                    <td className="py-3 pr-4">{v.vet.name}{v.vet.clinic && <span className="block text-xs text-neutral-500">{v.vet.clinic}</span>}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">{v.scope === "batch" ? "Whole batch" : "This animal"}</td>
                    <td className="py-3"><VerificationBadge status={v.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {profile.treatments.length > 0 && (
        <section>
          <h3 className="font-semibold mb-3">Treatment history</h3>
          <ul className="space-y-3">
            {profile.treatments.map((t) => (
              <li key={t.id} className="text-sm">
                <p className="font-semibold">{t.treatment} <span className="font-normal text-neutral-500">· {formatDate(t.date)}</span></p>
                <p className="text-neutral-600">{t.reason}{t.vet && `, ${t.vet.name}`}{t.notes && `. ${t.notes}`}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.certificates.length > 0 && (
        <section>
          <h3 className="font-semibold mb-3">Health certificates</h3>
          <ul className="space-y-3">
            {profile.certificates.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-neutral-50 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-5 h-5 text-neutral-400 shrink-0" aria-hidden />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm">{c.title}</p>
                    <p className="text-xs text-neutral-500">{c.issuedBy} · {formatDate(c.issuedOn)} · {c.fileName}</p>
                  </div>
                </div>
                <VerificationBadge status={c.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
