import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardList, Eye, Hourglass, PackageCheck } from "lucide-react";
import { Card, StatTile } from "@/components/dashboard/ui";
import { AvailabilityBadge, ListingTypeBadge, SampleDataNote } from "@/components/farm/badges";
import HealthRecordsView from "@/components/farm/HealthRecordsView";
import { DeliverySettings, HealthUploadPanel } from "@/components/farm/seller/ListingManagePanels";
import OrdersTable from "@/components/farm/seller/OrdersTable";
import StockEditor from "@/components/farm/seller/StockEditor";
import { farmListings, getFarmListing } from "@/data/farm";
import { farmCategoryEmoji } from "@/data/farmCategories";
import { minOrderOf, unitPriceOf } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import { getSellerOrders } from "@/server/dal/orders";
import { uid } from "@/server/ids";
import { requireSession } from "@/server/session";

export function generateStaticParams() {
  return farmListings.map((l) => ({ id: l.id }));
}

export default function ManageFarmListingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/seller/listings" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> All listings
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <ManageListing params={params} />
      </Suspense>
    </>
  );
}

async function ManageListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession("seller");
  const listing = getFarmListing(id);
  // A seller can only manage their own listings. The sample listing details still come from sample data,
  // and its orders come from the database, filtered to this seller by the server.
  if (!listing || session.sellerId !== uid("seller", listing.farm.name)) notFound();

  const rows = (await getSellerOrders(session)).filter((o) => o.listingId === uid("listing", `farm:${listing.id}`));
  const open = rows.filter((o) => o.status === "Requested").length;
  const reservedQty = rows.filter((o) => o.status === "Reserved" || o.status === "Confirmed").reduce((n, o) => n + o.quantity, 0);
  const orders = rows;

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] bg-primary-100 p-6 sm:p-8 flex flex-wrap items-center gap-6">
        <span className="w-24 h-24 rounded-3xl bg-white/70 flex items-center justify-center text-6xl" aria-hidden>{farmCategoryEmoji(listing.categoryId)}</span>
        <div className="flex-1 min-w-[12rem]">
          <div className="flex flex-wrap items-center gap-2"><ListingTypeBadge type={listing.type} className="bg-white! text-primary-700!" /><AvailabilityBadge listing={listing} /></div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{listing.title}</h1>
          <p className="text-neutral-700">{listing.breed} · {listing.ageText} · {formatMoney(unitPriceOf(listing))}{listing.type === "individual" ? "" : ` per animal, min ${minOrderOf(listing)}`}</p>
        </div>
        <Link href={`/farm/${listing.id}`} className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors"><Eye className="w-4 h-4" aria-hidden /> View public listing</Link>
      </section>

      <SampleDataNote>Sample data. Edits on this page apply to this view only until the backend is connected.</SampleDataNote>

      <div className="grid grid-cols-3 gap-4">
        <StatTile label="Requests to review" value={open} tint="bg-amber-100" icon={ClipboardList} />
        <StatTile label="Reserved quantity" value={reservedQty.toLocaleString("en-US")} tint="bg-sky-100" icon={PackageCheck} />
        <StatTile label={listing.type === "upcoming" ? "Pre-ordered" : "Orders"} value={listing.type === "upcoming" ? listing.preorderedQuantity.toLocaleString("en-US") : orders.length} tint="bg-accent-100" icon={Hourglass} />
      </div>

      <Card title="Inventory & availability"><StockEditor listing={listing} /></Card>

      <div>
        <h2 className="font-bold text-lg mb-3">Orders &amp; reservations</h2>
        <OrdersTable rows={rows} showListing={false} />
      </div>

      <Card title="Health & vaccination records">
        <HealthRecordsView profile={listing.health} />
        <div className="mt-8 border-t border-neutral-100 pt-6">
          <h3 className="font-semibold mb-4">Add records</h3>
          <HealthUploadPanel />
        </div>
      </Card>

      <Card title="Delivery options"><DeliverySettings initial={listing.delivery} /></Card>
    </div>
  );
}
