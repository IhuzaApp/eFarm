"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Wider for detail views, narrower for short forms. */
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
}

const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };

/**
 * A popup built on the browser's own dialog element, so Esc closes it, focus stays inside while it is open, and the page
 * behind cannot be clicked. It also closes with the X button or a click on the dimmed area. Its content is only
 * rendered while open, so a form inside always starts empty.
 */
export default function AdminModal({ open, onClose, title, description, size = "md", children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The first field that asks for it gets the cursor, so the person can start typing straight away.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Esc is handled here too, so closing never depends on the browser's own rules for the key.
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } }}
      // A click on the dimmed area lands on the dialog itself, not on anything inside it.
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-label={title}
      className={cn("m-auto max-h-[90vh] w-[calc(100vw-2rem)] overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-[2px]", widths[size])}
    >
      {open && (
        <div className="flex max-h-[90vh] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </header>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}
