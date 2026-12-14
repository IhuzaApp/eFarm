"use client";

import { Heart } from "lucide-react";
import { useFavorites } from "@/store/favorites";
import { cn } from "@/lib/utils";

export default function FavoriteButton({ id, name }: { id: string; name: string }) {
  const saved = useFavorites((s) => s.ids.includes(id));
  const toggle = useFavorites((s) => s.toggle);

  return (
    <button
      type="button"
      onClick={() => toggle(id)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      className="rounded-full border border-neutral-200 py-3 font-semibold hover:bg-neutral-50 transition-colors inline-flex items-center justify-center gap-2"
    >
      <Heart className={cn("w-5 h-5", saved ? "fill-accent-500 text-accent-500" : "")} />
      {saved ? "Saved" : "Save"}
    </button>
  );
}
