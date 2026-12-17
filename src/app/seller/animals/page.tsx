import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/ui";
import OwnedAnimalsRows from "@/components/dashboard/OwnedAnimalsRows";
import { EmptyState } from "@/components/farm/StateViews";
import SaleControls from "@/components/farm/seller/SaleControls";
import IdChip from "@/components/registry/IdChip";
import MediaPanel from "@/components/media/MediaPanel";
import { animalCategoryEmoji } from "@/data/categories";
import { toOwnedAnimal } from "@/lib/animals";
import { listMyAnimalPhotos } from "@/server/dal/media";
import { listOwnedAnimals } from "@/server/dal/registry";
import { requireSession } from "@/server/session";

export const metadata = { title: "My animals | eFarm" };

const statusLabel: Record<string, string> = { not_for_sale: "Private record", for_sale: "Offered for sale", adoption: "Offered for adoption", upcoming: "Upcoming", reserved: "Reserved", sold: "Sold" };
const verificationLabel: Record<string, string> = { pending: "Waiting for eFarm approval", verified: "Approved", rejected: "Not approved" };

export default async function SellerAnimalsPage() {
  const session = await requireSession("seller");
  const [animals, personal] = await Promise.all([listMyAnimalPhotos(session), listOwnedAnimals(session)]);
  const own = personal.map(toOwnedAnimal);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My animals"
        subtitle="Animals registered to your seller profile, with their photos. Animals you offer for sale are checked by the eFarm support team, photos included, and then appear in Explore. Private records need no check."
        action={<Link href="/seller/animals/add" className="inline-flex items-center gap-2 rounded-full bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-700"><Plus className="h-4 w-4" aria-hidden /> Register an animal</Link>}
      />
      {animals.length === 0 ? (
        <EmptyState emoji="🐾" title="No animals registered yet" text="Register an animal to give it a permanent ID, photos and a health record." action={{ href: "/seller/animals/add", label: "Register an animal" }} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {animals.map((a) => (
            <li key={a.id} className="rounded-3xl bg-white p-5 shadow-soft">
              <div className="mb-4 flex items-start gap-3">
                <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-3xl">{animalCategoryEmoji(a.categoryId)}</span>
                <div className="min-w-0">
                  <h2 className="truncate font-bold">{a.name}{a.quantity > 1 && <span className="font-normal text-neutral-500"> · {a.quantity.toLocaleString("en-US")} animals</span>}</h2>
                  <p className="text-sm text-neutral-600">{a.breed || "Breed not set"}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2"><IdChip id={a.id} /><span className="text-xs text-neutral-500">{statusLabel[a.status] ?? a.status}{a.verification !== "not_required" && ` · ${verificationLabel[a.verification] ?? a.verification}`}</span></div>
                </div>
              </div>
              <MediaPanel show={["animal_photo"]} items={a.items} target={a.id} canAdd={["animal_photo"]} emptyText="No photos yet. The animal's emoji is shown until one is added." />
              <SaleControls id={a.id} status={a.status} verification={a.verification} />
            </li>
          ))}
        </ul>
      )}

      <section aria-label="My own animals" className="space-y-3 pt-2">
        <h2 className="text-xl font-bold">My own pets and animals</h2>
        <p className="text-sm text-neutral-600">It is one account, so everything you had before you became a seller is still here: your pets and the animals you bought. These are personal records and are not for sale.</p>
        <OwnedAnimalsRows animals={own} />
      </section>
    </div>
  );
}
