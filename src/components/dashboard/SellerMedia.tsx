import MediaPanel from "@/components/media/MediaPanel";
import type { MediaItem } from "@/lib/media";

/** A seller's verification documents. Admins open these before they verify the account. */
export default function SellerMedia({ sellerId, documents }: { sellerId?: string; documents: MediaItem[] }) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-soft" aria-label="Verification documents">
      <h2 className="text-lg font-bold">Verification documents</h2>
      <p className="mb-4 mt-1 text-sm text-neutral-600">Upload your licence, business registration or ID. The eFarm support team checks these before they verify your account.</p>
      {sellerId ? (
        <MediaPanel show={["seller_document"]} items={documents} target={sellerId} canAdd={["seller_document"]} emptyText="No documents uploaded yet." />
      ) : (
        <p className="text-sm text-neutral-500">This account has no seller profile yet.</p>
      )}
    </section>
  );
}
