"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

interface Place {
  text: string;
  main: string;
  secondary: string;
}

/**
 * A text box that suggests places in Rwanda as the person types (Google Places, through our own /api/places).
 * It is still an ordinary text box: if no suggestion fits, or the search is not available, what was typed is used as it is.
 * `scope` "area" suggests towns and districts, "address" suggests streets and landmarks too.
 */
export default function PlaceInput({
  value,
  onChange,
  onPick,
  scope = "address",
  id,
  placeholder,
  className,
  invalid,
  autoFocus,
  name,
}: {
  value: string;
  onChange: (text: string) => void;
  /** Called when a suggestion is chosen, with the place and its short name. */
  onPick?: (place: Place) => void;
  scope?: "area" | "address";
  id?: string;
  placeholder?: string;
  className?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  name?: string;
}) {
  const listId = useId();
  const [places, setPlaces] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // One session token per search, so Google bills the whole typing session once.
  const session = useRef(crypto.randomUUID());
  const skip = useRef(false);
  // Results of an older, longer text are not shown once the text is cleared.
  const shown = value.trim().length < 3 ? [] : places;

  useEffect(() => {
    if (skip.current) {
      skip.current = false;
      return;
    }
    const q = value.trim();
    if (q.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/places?q=${encodeURIComponent(q)}&scope=${scope}&t=${session.current}`, { signal: controller.signal });
        const data = (await res.json()) as { places?: Place[] };
        setPlaces(data.places ?? []);
        setActive(-1);
        setOpen(true);
      } catch {
        // A stopped or failed search just shows no suggestions.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, scope]);

  const pick = (p: Place) => {
    skip.current = true;
    onChange(scope === "area" ? p.main : p.text);
    onPick?.(p);
    setPlaces([]);
    setOpen(false);
    session.current = crypto.randomUUID();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || shown.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % shown.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i <= 0 ? shown.length - 1 : i - 1)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(shown[active]); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => shown.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={open && shown.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid}
        data-autofocus={autoFocus ? "" : undefined}
        className={className}
      />
      {open && shown.length > 0 && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-auto rounded-2xl border border-neutral-200 bg-white p-1 shadow-lg">
          {shown.map((p, i) => (
            <li key={`${p.text}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)} className={cn("flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-sm", i === active ? "bg-primary-50" : "hover:bg-neutral-50")}>
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                <span className="min-w-0"><span className="block truncate font-semibold">{p.main}</span>{p.secondary && <span className="block truncate text-xs text-neutral-500">{p.secondary}</span>}</span>
              </button>
            </li>
          ))}
          <li className="px-3 py-1.5 text-right text-[10px] text-neutral-400" aria-hidden>Powered by Google</li>
        </ul>
      )}
    </div>
  );
}
