import MediaPanel from "@/components/media/MediaPanel";
import { Badge, Panel, type Tone } from "@/components/admin/ui";
import { listSellerDocumentsForAdmin } from "@/server/dal/media";
import { requireSession } from "@/server/session";

const tone: Record<string, Tone> = { pending: "warning", verified: "success", rejected: "neutral", suspended: "danger" };

/** Documents that real seller accounts have uploaded, so they can be checked next to the verification list. */
export default async function SellerDocumentsReview() {
  const session = await requireSession("admin");
  const sellers = await listSellerDocumentsForAdmin(session);

  return (
    <div className="mt-6">
      <Panel title="Uploaded verification documents" description="Files that seller accounts uploaded from their settings. Open each one before verifying the seller.">
        {sellers.length === 0 ? (
          <p className="text-sm text-slate-500">No seller has uploaded documents yet.</p>
        ) : (
          <ul className="space-y-6">
            {sellers.map((s) => (
              <li key={s.sellerId}>
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">{s.name} <Badge tone={tone[s.status] ?? "neutral"}>{s.status}</Badge></p>
                <MediaPanel show={["seller_document"]} items={s.items} emptyText="No documents." />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
