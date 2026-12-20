import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import MediaPanel from "@/components/media/MediaPanel";
import PersonActions from "@/components/admin/PersonActions";
import PersonTabs from "@/components/admin/PersonTabs";
import { Badge, Panel, type Tone } from "@/components/admin/ui";
import { formatDate } from "@/lib/farm";
import type { MediaItem } from "@/lib/media";
import type { AdminPerson } from "@/types/adminData";

const roleLabel = { buyer: "Buyer", seller: "Seller", veterinarian: "Veterinarian", admin: "Admin" } as const;
const statusTone: Record<string, Tone> = { active: "success", verified: "success", pending: "warning", suspended: "danger", rejected: "neutral" };
const kindLabel: Record<string, string> = { individual: "Individual", breeder: "Breeder", farm: "Farm or hatchery", rescue: "Shelter or rescue" };
const idLabel = { national_id: "National ID card", passport: "Passport" };
const listingTone: Record<string, Tone> = { active: "success", pending_review: "warning", flagged: "danger", removed: "neutral", sold: "neutral", draft: "neutral" };

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-3 gap-4 py-3"><dt className="text-slate-500">{k}</dt><dd className="col-span-2 break-words font-medium text-slate-900">{v || "Not given"}</dd></div>
      ))}
    </dl>
  );
}

/**
 * One vet, seller or user. The details, the identity files and the activity each have their own tab, so the page opens on a short summary
 * and the ID photos are only a click away.
 */
export default function PersonDetail({ person, files, back, view, selfId }: { person: AdminPerson; files: MediaItem[]; back: { href: string; label: string }; view: "vet" | "seller" | "user"; selfId: string }) {
  const { seller, vet } = person;
  const status = view === "seller" && seller ? seller.status : person.status;
  const actionId = view === "seller" && seller ? seller.id : person.id;

  const details = (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title="Account">
        <Facts rows={[
          ["Name", person.name], ["Email", person.email], ["Phone", person.phone], ["City", person.city], ["Role", roleLabel[person.role]],
          ["Joined", formatDate(person.joined.slice(0, 10))], ["Last active", person.lastActive ? formatDate(person.lastActive.slice(0, 10)) : "Never"], ["Orders as a buyer", String(person.orders)],
        ]} />
      </Panel>
      {vet && (
        <Panel title="Veterinary practice">
          <Facts rows={[["Clinic", vet.clinic], ["Licence number", vet.licence], ["District", vet.district], ["Animals looked up", String(vet.lookups)]]} />
        </Panel>
      )}
      {seller && (
        <Panel title="Seller profile">
          <Facts rows={[
            ["Business", seller.name], ["Type", kindLabel[seller.kind] ?? seller.kind], ["City", seller.city], ["District", seller.district], ["About", seller.about],
            ["Verified", seller.verifiedAt ? formatDate(seller.verifiedAt.slice(0, 10)) : "Not yet"],
          ]} />
        </Panel>
      )}
      {(vet || seller) && (
        <Panel title="Payout details" description="Where this person asked to be paid. Check these before you send money.">
          {person.payout ? (
            <Facts rows={person.payout.method === "bank"
              ? [["Method", "Bank account"], ["Account name", person.payout.accountName], ["Bank", `${person.payout.bankName}, ${person.payout.bankCountry}`], ["Account number", person.payout.accountNumber], ["SWIFT / BIC", person.payout.swiftCode], ["Branch", person.payout.branch]]
              : [["Method", person.payout.mobileNetwork === "airtel" ? "Airtel Money" : "MTN Mobile Money"], ["Account name", person.payout.accountName], ["Number", person.payout.mobileNumber]]} />
          ) : (
            <p className="text-sm text-slate-500">No payout details added yet.</p>
          )}
        </Panel>
      )}
    </div>
  );

  const identity = (
    <div className="space-y-6">
      <Panel title="Identity" description="Compare the face on the selfie with the photo on the ID, and check the name and number, before you approve.">
        {person.identity ? (
          <p className="mb-4 text-sm text-slate-700"><span className="font-semibold">{idLabel[person.identity.type]}</span> number <span className="font-mono">{person.identity.number}</span></p>
        ) : (
          <p className="mb-4 text-sm text-slate-500">No ID details were submitted.</p>
        )}
        <MediaPanel show={["identity_document", "selfie", "vet_certificate"]} items={files} emptyText="No ID photo, selfie or certificate has been uploaded." />
      </Panel>
      {seller && (
        <Panel title="Seller verification documents" description="Files this seller uploaded from their settings.">
          <MediaPanel show={["seller_document"]} items={files} emptyText="No documents uploaded." />
        </Panel>
      )}
    </div>
  );

  const activity = (
    <div className="space-y-6">
      {seller && (
        <Panel title="Listings">
          {seller.listings.length === 0 ? <p className="text-sm text-slate-500">No listings yet.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {seller.listings.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2.5"><span className="font-medium text-slate-900">{l.title}</span><Badge tone={listingTone[l.status] ?? "neutral"}>{l.status.replace("_", " ")}</Badge></li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      {vet && (
        <Panel title="Recent animal lookups">
          {vet.recent.length === 0 ? <p className="text-sm text-slate-500">This vet has not opened any animal yet.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {vet.recent.map((r, i) => (
                <li key={`${r.animalId}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/admin/animals/${r.animalId}`} className="font-medium text-slate-900 underline-offset-2 hover:underline">{r.animalName} <span className="font-mono text-xs text-slate-500">{r.animalId}</span></Link>
                  <span className="text-xs text-slate-500">{formatDate(r.at.slice(0, 10))}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      {!seller && !vet && <Panel title="Activity"><p className="text-sm text-slate-500">This account has placed {person.orders} order{person.orders === 1 ? "" : "s"}.</p></Panel>}
    </div>
  );

  return (
    <>
      <Link href={back.href} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" aria-hidden /> {back.label}</Link>

      <header className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">{person.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-slate-900">{view === "seller" && seller ? seller.name : person.name}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <Badge tone={statusTone[status] ?? "neutral"}>{status}</Badge> {roleLabel[person.role]} · {person.email}
          </p>
        </div>
        <PersonActions kind={view} id={actionId} status={status as "pending" | "active" | "verified" | "suspended" | "rejected"} locked={person.id === selfId || person.role === "admin"} />
      </header>

      <PersonTabs tabs={[
        { id: "details", label: "Details", content: details },
        { id: "identity", label: "Identity and documents", content: identity },
        { id: "activity", label: view === "vet" ? "Lookups" : "Activity", content: activity },
      ]} />
    </>
  );
}
