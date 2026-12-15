"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { countries, countryByIso, countryByName, DEFAULT_COUNTRY } from "@/lib/countries";
import { joinPhone, splitPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

const box = "rounded-2xl border border-neutral-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

function Flag({ src }: { src: string }) {
  return <Image src={src} alt="" width={20} height={15} unoptimized className="h-[15px] w-5 shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.12)]" />;
}

interface Props {
  id: string;
  /** The saved number, for example "+250 788 000 000". */
  value: string;
  onChange: (value: string) => void;
  /** Country to start from when there is no saved number, usually the account's country by name. */
  countryName?: string;
  disabled?: boolean;
  invalid?: boolean;
}

/** A phone field with a searchable country-code picker that shows each country's flag. */
export default function PhoneInput({ id, value, onChange, countryName, disabled, invalid }: Props) {
  const [initial] = useState(() => splitPhone(value, countryByName(countryName)?.iso ?? DEFAULT_COUNTRY));
  const [iso, setIso] = useState(initial.iso);
  const [national, setNational] = useState(initial.national);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const listId = useId();
  const selected = countryByIso(iso);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, "");
    if (!q) return countries;
    return countries.filter((c) => c.name.toLowerCase().includes(q) || c.dial.startsWith(q) || c.iso.toLowerCase() === q);
  }, [query]);

  const close = (focusTrigger: boolean) => {
    setOpen(false);
    setQuery("");
    if (focusTrigger) trigger.current?.focus();
  };

  const pick = (next: typeof iso) => {
    setIso(next);
    onChange(joinPhone(next, national));
    close(true);
  };

  const options = () => Array.from(root.current?.querySelectorAll<HTMLElement>("[role=option]") ?? []);
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); close(true); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = options();
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") items[Math.min(at + 1, items.length - 1)]?.focus();
    else if (at <= 0) search.current?.focus();
    else items[at - 1]?.focus();
  };

  return (
    <div ref={root} className="relative flex gap-2">
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Country code, ${selected?.name ?? "none"} plus ${selected?.dial ?? ""}`}
        onClick={() => { setOpen((o) => !o); setTimeout(() => search.current?.focus(), 0); }}
        className={cn(box, "flex shrink-0 items-center gap-2 px-3 py-3 disabled:bg-neutral-50 disabled:text-neutral-500", invalid && "border-rose-400")}
      >
        {selected && <Flag src={selected.flag} />}
        <span className="tabular-nums">+{selected?.dial}</span>
        <ChevronDown className="h-4 w-4 text-neutral-500" aria-hidden />
      </button>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        disabled={disabled}
        aria-invalid={invalid || undefined}
        placeholder="788 000 000"
        value={national}
        onChange={(e) => { setNational(e.target.value); onChange(joinPhone(iso, e.target.value)); }}
        className={cn(box, "min-w-0 flex-1 px-4 py-3 disabled:bg-neutral-50 disabled:text-neutral-500", invalid && "border-rose-400")}
      />

      {open && (
        <div onKeyDown={onListKey} className="absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-neutral-200 bg-white p-2 shadow-lg">
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search country or code"
            aria-label="Search countries"
            className={cn(box, "mb-2 w-full px-3 py-2")}
          />
          <ul id={listId} role="listbox" aria-label="Countries" className="max-h-64 overflow-y-auto">
            {shown.map((c) => (
              <li key={c.iso} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={c.iso === iso}
                  onClick={() => pick(c.iso)}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-neutral-100 focus:bg-neutral-100 focus:outline-none", c.iso === iso && "bg-primary-50 font-semibold")}
                >
                  <Flag src={c.flag} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="tabular-nums text-neutral-500">+{c.dial}</span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-4 text-center text-sm text-neutral-500">No country found</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
