import Link from "next/link";
import { StatusPill } from "@/components/dashboard/ui";
import { VerificationBadge } from "@/components/farm/badges";
import IdChip from "@/components/registry/IdChip";
import AnimalAvatar from "@/components/media/AnimalAvatar";
import type { OwnedAnimal } from "@/lib/animals";

export default function OwnedAnimalCard({ animal, variant = "tile" }: { animal: OwnedAnimal; variant?: "tile" | "row" }) {
  const status =
    animal.status.type === "vaccination" ? <StatusPill status={animal.status.value} /> : <VerificationBadge status={animal.status.verified ? "verified" : "pending"} />;

  if (variant === "row") {
    return (
      <Link href={animal.href} className={`flex items-center gap-3 sm:gap-4 rounded-2xl p-3 sm:p-4 ${animal.tint} hover:shadow-soft transition-shadow`}>
        <AnimalAvatar photo={animal.photo} emoji={animal.emoji} name={animal.name} className="h-16 w-16 shrink-0 rounded-2xl text-5xl" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-lg truncate">{animal.name}</p>
          <p className="text-sm text-neutral-700 truncate">{animal.subtitle}{animal.quantity > 1 && ` · ${animal.quantity.toLocaleString("en-US")} animals`}</p>
          {animal.registryId && <IdChip id={animal.registryId} className="mt-1" />}
        </div>
        {status}
      </Link>
    );
  }

  return (
    <Link href={animal.href} className="group block h-full bg-white rounded-3xl p-3 shadow-soft hover:shadow-lift hover:-translate-y-0.5 transition-all">
      <AnimalAvatar photo={animal.photo} emoji={animal.emoji} name={animal.name} className={`h-40 w-full rounded-2xl ${animal.tint} text-8xl group-hover:scale-[1.02] transition-transform`} />
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-bold leading-tight">{animal.name}</h2>
          {status}
        </div>
        <p className="text-sm text-neutral-600 mt-1">{animal.subtitle}</p>
        {animal.registryId && <IdChip id={animal.registryId} className="mt-2" />}
        {animal.quantity > 1 && <p className="mt-2 text-sm font-semibold">{animal.quantity.toLocaleString("en-US")} animals</p>}
      </div>
    </Link>
  );
}
