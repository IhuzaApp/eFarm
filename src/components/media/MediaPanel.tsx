"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Upload } from "lucide-react";
import { deleteMediaAction } from "@/app/actions/media";
import { maxBytesFor, mediaKindLabel, uploadMessages, type MediaItem, type MediaKind, type UploadResult } from "@/lib/media";
import { formatDate } from "@/lib/farm";
import { cn } from "@/lib/utils";

interface Props {
  /** Which files this panel lists. */
  show: MediaKind[];
  items: MediaItem[];
  /** The animal's ID, or the seller's ID for verification documents. Leave out when the viewer can only look. */
  target?: string;
  /** The kinds the viewer can add here. Empty or missing means view only. */
  canAdd?: MediaKind[];
  emptyText: string;
  className?: string;
}

const accept = (kind: MediaKind) => (kind === "animal_photo" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf");

/** Lists photos and documents and, for people who may add files, uploads them. The server checks everything again. */
export default function MediaPanel({ show, items, target, canAdd = [], emptyText, className }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<MediaKind>(canAdd[0] ?? show[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, startRemoving] = useTransition();

  const shown = items.filter((i) => show.includes(i.kind));
  const photos = shown.filter((i) => i.isImage);
  const files = shown.filter((i) => !i.isImage);
  const canUpload = canAdd.length > 0 && !!target;
  const idBase = `${target ?? "none"}-${show.join("-")}`;

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    const file = input.current?.files?.[0];
    if (!file) return setError(uploadMessages.invalid);
    if (file.size > maxBytesFor(kind)) return setError(uploadMessages["too-big"]);
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("kind", kind);
      body.set("target", target ?? "");
      body.set("file", file);
      const res = await fetch("/media", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as { result?: UploadResult; message?: string } | null;
      if (res.ok && json?.result === "done") {
        if (input.current) input.current.value = "";
        router.refresh();
      } else {
        setError(json?.message ?? uploadMessages["storage-failed"]);
      }
    } catch {
      setError(uploadMessages["storage-failed"]);
    } finally {
      setBusy(false);
    }
  };

  const remove = (item: MediaItem) => {
    if (!window.confirm(`Remove ${item.name}?`)) return;
    startRemoving(async () => {
      if (!(await deleteMediaAction(item.id))) setError("That file could not be removed.");
      router.refresh();
    });
  };

  const deleteButton = (item: MediaItem, style: string) =>
    item.canDelete && (
      <button type="button" onClick={() => remove(item)} disabled={removing} aria-label={`Remove ${item.name}`} className={style}>
        <Trash2 className="h-3.5 w-3.5" aria-hidden />
      </button>
    );

  return (
    <div className={cn("space-y-4", className)}>
      {shown.length === 0 && <p className="text-sm text-neutral-500">{emptyText}</p>}

      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="block aspect-square" aria-label={`Open ${p.name}`}>
                {/* Private files are served by our own route, so the browser must load them directly with the sign-in cookie. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
              </a>
              <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-xs">
                <span className="min-w-0 truncate text-neutral-600">{mediaKindLabel[p.kind]}</span>
                {deleteButton(p, "rounded p-1 text-neutral-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50")}
              </div>
            </li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <FileText className="h-5 w-5 shrink-0 text-neutral-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-primary-700 hover:underline">{f.name}</a>
                <p className="text-xs text-neutral-500">{mediaKindLabel[f.kind]}{f.uploadedBy && ` · ${f.uploadedBy}`} · {formatDate(f.at.slice(0, 10))}</p>
              </div>
              {deleteButton(f, "rounded p-1.5 text-neutral-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50")}
            </li>
          ))}
        </ul>
      )}

      {canUpload && (
        <form onSubmit={upload} className="flex flex-wrap items-end gap-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3">
          {canAdd.length > 1 && (
            <div>
              <label htmlFor={`kind-${idBase}`} className="mb-1 block text-xs font-medium text-neutral-600">Type</label>
              <select id={`kind-${idBase}`} value={kind} onChange={(e) => setKind(e.target.value as MediaKind)} disabled={busy} className="rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-sm">
                {canAdd.map((k) => <option key={k} value={k}>{mediaKindLabel[k]}</option>)}
              </select>
            </div>
          )}
          <div className="min-w-0 flex-1">
            <label htmlFor={`file-${idBase}`} className="mb-1 block text-xs font-medium text-neutral-600">
              {kind === "animal_photo" ? "Photo (JPG, PNG or WebP, up to 5 MB)" : "File (JPG, PNG, WebP or PDF, up to 10 MB)"}
            </label>
            <input id={`file-${idBase}`} ref={input} type="file" accept={accept(kind)} disabled={busy} onChange={() => setError("")} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-200 file:px-3 file:py-2 file:text-sm file:font-medium" />
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
            <Upload className="h-4 w-4" aria-hidden /> {busy ? "Uploading…" : "Upload"}
          </button>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
