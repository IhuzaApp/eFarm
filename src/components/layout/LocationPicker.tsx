"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, MapPin, X } from "lucide-react";
import PlaceInput from "@/components/ui/PlaceInput";
import { cn } from "@/lib/utils";
import { useLocation } from "@/store/location";

/** The "animals near" button. Choosing a place (suggested by Google) shows it here and opens the marketplace for that place. */
export default function LocationPicker({ variant }: { variant: "pill" | "compact" }) {
  const router = useRouter();
  const label = useLocation((s) => s.label);
  const choose = useLocation((s) => s.set);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const apply = (shown: string, search: string) => {
    const clean = search.trim();
    if (clean.length < 2) return;
    choose(shown.trim() || clean, clean);
    setOpen(false);
    setText("");
    router.push(`/marketplace?location=${encodeURIComponent(clean)}`);
  };

  return (
    <div ref={box} className={cn("relative", variant === "pill" ? "hidden xl:block shrink-0" : "min-w-0")}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Animals near ${label}. Change place`}
        className={cn(
          variant === "pill"
            ? "flex items-center gap-2 rounded-full bg-white border border-neutral-200 px-4 py-2 text-sm font-medium hover:border-primary-300 transition-colors"
            : "block text-left leading-tight",
        )}
      >
        {variant === "pill" ? (
          <>
            <MapPin className="w-4 h-4 text-primary-600" aria-hidden /> <span className="max-w-48 truncate">{label}</span> <ChevronDown className="w-4 h-4 text-neutral-400" aria-hidden />
          </>
        ) : (
          <>
            <span className="block text-[11px] text-neutral-500">Animals near</span>
            <span className="flex items-center gap-1 text-sm font-bold text-neutral-900"><MapPin className="w-3.5 h-3.5 shrink-0 text-primary-600" aria-hidden /> <span className="max-w-40 truncate">{label}</span> <ChevronDown className="h-3.5 w-3.5 text-neutral-400" aria-hidden /></span>
          </>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Choose a place" className="absolute left-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border border-neutral-200 bg-white p-4 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Show animals near</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1 text-neutral-500 hover:bg-neutral-100"><X className="h-4 w-4" aria-hidden /></button>
          </div>
          <PlaceInput
            scope="area"
            value={text}
            onChange={setText}
            onPick={(p) => apply(p.text, p.main)}
            autoFocus
            placeholder="Search a town or district"
            className="w-full rounded-2xl border border-neutral-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p className="mt-2 text-xs text-neutral-500">Only the area is used, never an exact address.</p>
          {text.trim().length >= 2 && (
            <button type="button" onClick={() => apply(text, text)} className="mt-3 w-full rounded-full bg-primary-600 py-2 text-sm font-semibold text-white hover:bg-primary-700">Show animals near &ldquo;{text.trim()}&rdquo;</button>
          )}
        </div>
      )}
    </div>
  );
}
