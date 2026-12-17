"use client";

import { useRef, useState } from "react";
import { Camera, FileText, ImagePlus, RefreshCw } from "lucide-react";
import { compressImage } from "@/lib/image";

interface Props {
  id: string;
  label: string;
  hint: string;
  /** True when a PDF is also accepted. */
  allowPdf?: boolean;
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
}

/** Adds a photo of a document: take it with the camera or pick a file. Pictures are shrunk before they are sent. */
export default function DocumentCapture({ id, label, hint, allowPdf = false, file, onChange, error }: Props) {
  const [busy, setBusy] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState<{ file: File; url: string } | null>(null);
  // The picture is shown from a local address made when the file changes and let go of when it is replaced.
  if ((shown?.file ?? null) !== file) {
    if (shown) URL.revokeObjectURL(shown.url);
    setShown(file && file.type.startsWith("image/") ? { file, url: URL.createObjectURL(file) } : file ? { file, url: "" } : null);
  }
  const preview = shown?.url || undefined;

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    setBusy(true);
    onChange(await compressImage(chosen));
    setBusy(false);
  };

  return (
    <div>
      <p className="mb-1.5 px-1 text-sm font-medium text-neutral-700">{label}</p>
      <div className={`rounded-3xl border border-dashed bg-white p-4 text-center shadow-sm ${error ? "border-rose-400" : "border-neutral-300"}`}>
        {file ? (
          <div className="flex items-center gap-3 text-left">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-20 w-28 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl bg-neutral-100"><FileText className="h-8 w-8 text-neutral-400" aria-hidden /></span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-neutral-500">{Math.max(1, Math.round(file.size / 1024))} KB</p>
              <button type="button" onClick={() => gallery.current?.click()} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Replace
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs text-neutral-500">{hint}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => camera.current?.click()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
                <Camera className="h-4 w-4" aria-hidden /> Take a photo
              </button>
              <button type="button" onClick={() => gallery.current?.click()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-neutral-50 disabled:opacity-60">
                <ImagePlus className="h-4 w-4" aria-hidden /> {allowPdf ? "Choose a file" : "Choose a photo"}
              </button>
            </div>
          </>
        )}
        <input id={id} ref={camera} type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" tabIndex={-1} />
        <input ref={gallery} type="file" accept={allowPdf ? "image/jpeg,image/png,image/webp,application/pdf" : "image/jpeg,image/png,image/webp"} onChange={pick} className="sr-only" tabIndex={-1} />
      </div>
      {busy && <p className="mt-1 px-1 text-xs text-neutral-500">Preparing your photo…</p>}
      {error && <p role="alert" className="mt-1 px-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}
