import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, MapPin, MessageSquare, ShieldCheck, Star, Syringe } from "lucide-react";
import FavoriteButton from "@/components/marketplace/FavoriteButton";
import PetImage from "@/components/marketplace/PetImage";
import PetRequestButton from "@/components/marketplace/PetRequestButton";
import IdChip from "@/components/registry/IdChip";
import { categoryEmoji } from "@/data/mockPets";
import { formatMoney } from "@/lib/utils";
import { getListingRegistryId, getMarketItem } from "@/server/dal/market";
import { getListingDeliveryOptions } from "@/server/dal/orders";

export default function PetDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link href="/marketplace" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-6">
        <ArrowLeft className="w-4 h-4" /> Back to marketplace
      </Link>
      <Suspense fallback={<div className="h-96 rounded-3xl bg-neutral-100 animate-pulse" />}>
        <PetDetails params={params} />
      </Suspense>
    </div>
  );
}

async function PetDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getMarketItem(id, "pet");
  if (!item || item.kind !== "pet") notFound();
  const pet = item.pet;
  const registryId = await getListingRegistryId(id);
  const deliveryOptions = await getListingDeliveryOptions(id);

  return (
    <div className="grid gap-8 lg:grid-cols-5">
      <div className="lg:col-span-3 grid grid-cols-2 gap-3">
        {(pet.images.length ? pet.images : [""]).map((src, i) => (
          <div key={src || "placeholder"} className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-100 to-accent-100 ${i === 0 ? "col-span-2 aspect-[4/3]" : "aspect-square"}`}>
            <PetImage src={src} alt={`${pet.name} photo ${i + 1}`} emoji={categoryEmoji(pet.category)} priority={i === 0} sizes="(min-width: 1024px) 60vw, 100vw" />
          </div>
        ))}
      </div>

      <div className="lg:col-span-2 space-y-5">
        <div className="bg-white rounded-3xl p-6 shadow-soft">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${pet.isAdoption ? "bg-accent-100 text-accent-700" : "bg-primary-50 text-primary-700"}`}>
                {pet.sold ? (pet.isAdoption ? "Adopted" : "Sold") : pet.isAdoption ? "Adoption" : "For sale"}
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{pet.name}</h1>
              <p className="text-neutral-600">{pet.breed}</p>
              {registryId && <IdChip id={registryId} className="mt-2" />}
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-primary-700">{pet.isAdoption ? "Adoption" : formatMoney(pet.price ?? 0)}</p>
              <p className="text-xs text-neutral-500">{pet.isAdoption ? "Adoption fee applies" : "Purchase price"}</p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3 mt-6 text-sm">
            {[["Age", pet.age || "Not stated"], ["Gender", pet.gender], ["Health", pet.healthStatus]].map(([k, v]) => (
              <div key={k} className="bg-primary-50 rounded-2xl p-3">
                <dt className="text-neutral-500">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 text-neutral-700 leading-relaxed">{pet.description}</p>
          <p className="flex items-center gap-2 mt-4 text-sm text-neutral-600">
            <MapPin className="w-4 h-4 text-primary-600" /> Approximate location: {pet.location}
          </p>

          <div className="mt-6 grid gap-3">
            <PetRequestButton listingId={pet.id} name={pet.name} price={pet.price ?? 0} isAdoption={pet.isAdoption} sold={pet.sold} options={deliveryOptions} />
            <div className="grid grid-cols-2 gap-3">
              <button className="rounded-full border border-neutral-200 py-3 font-semibold hover:bg-neutral-50 transition-colors inline-flex items-center justify-center gap-2">
                <MessageSquare className="w-5 h-5" /> Contact seller
              </button>
              <FavoriteButton id={pet.id} name={pet.name} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-soft">
          <h2 className="font-bold mb-3 flex items-center gap-2"><Syringe className="w-5 h-5 text-primary-600" /> Health documentation</h2>
          <ul className="flex flex-wrap gap-2">
            {pet.vaccinations.map((v) => (
              <li key={v} className="rounded-full bg-primary-50 text-primary-700 px-3 py-1 text-sm font-medium">{v}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-neutral-600 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary-600" /> Microchip: {pet.microchip ? "Registered" : "Not registered"}
          </p>
          <p className="mt-2 text-xs text-neutral-500">Full medical records are shared only after an approved request.</p>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-soft">
          <h2 className="font-bold mb-3">Seller</h2>
          <p className="font-semibold flex items-center gap-1">
            {pet.seller.name}
            {pet.seller.verified && <BadgeCheck className="w-5 h-5 text-primary-600" aria-label="Verified seller" />}
          </p>
          <p className="text-sm text-neutral-600 flex items-center gap-1 mt-1">
            <Star className="w-4 h-4 fill-accent-400 text-accent-400" /> {pet.seller.rating} seller rating · {pet.seller.location}
          </p>
        </div>
      </div>
    </div>
  );
}
