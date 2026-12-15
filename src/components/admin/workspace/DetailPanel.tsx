"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Eye, FileText, MoreVertical, TriangleAlert, X } from "lucide-react";
import { revealAdminCodeAction } from "@/app/actions/escrow";
import { SolidChip } from "@/components/admin/workspace/QueuePanel";
import { formatDateTime } from "@/lib/admin";
import type { QueueAction, QueueItem } from "@/lib/adminQueue";
import { cn } from "@/lib/utils";
import { allAuditEntries, useAdminStore } from "@/store/admin";

type Tab = "Overview" | "Documents" | "Activity";
const tabs: Tab[] = ["Overview", "Documents", "Activity"];

export default function DetailPanel({ item, onAct, onClose }: { item: QueueItem; onAct: (item: QueueItem, action: QueueAction) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const log = useAdminStore((s) => s.log);
  const [code, setCode] = useState<string | undefined>();
  const [revealing, startReveal] = useTransition();
  const [codeError, setCodeError] = useState(false);

  const showCode = () => {
    if (!item.refId) return;
    const order = item.refId;
    startReveal(async () => {
      const result = await revealAdminCodeAction(order);
      if (result.ok) setCode(result.code);
      else setCodeError(true);
    });
  };

  const activity = allAuditEntries(log).filter((e) => item.title && e.target.toLowerCase().includes(item.title.toLowerCase()));

  return (
    <section aria-label="Details" className="flex max-h-[40rem] min-h-0 flex-1 flex-col rounded-2xl border border-neutral-200 bg-white shadow-lg xl:max-h-none">
      <div className="flex items-center justify-between gap-4 border-b border-neutral-100 px-5 pt-3">
        <div role="tablist" aria-label="Detail sections" className="flex items-center gap-5">
          {tabs.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 pb-2.5 text-sm transition-colors", tab === t ? "border-neutral-900 font-semibold text-neutral-900" : "border-transparent text-neutral-400 hover:text-neutral-700")}>{t}</button>
          ))}
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" className="mb-2 rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"><X className="w-4 h-4" /></button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold text-neutral-900"><span className="break-words">{item.title}</span> <SolidChip tone={item.chip.tone}>{item.chip.label}</SolidChip></h2>
            <p className="mt-0.5 text-sm text-neutral-500">{item.subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1 text-neutral-500">
            <Link href={item.href} aria-label={`Open ${item.area} page`} className="rounded-lg p-1.5 hover:bg-neutral-100"><ArrowUpRight className="w-4 h-4" /></Link>
            <span className="rounded-lg p-1.5" aria-hidden><MoreVertical className="w-4 h-4" /></span>
          </div>
        </div>

        {tab === "Overview" && (
          <>
            <dl className="mt-5 space-y-3 text-sm">
              {item.details.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3">
                  <dt className="text-neutral-500">{k}</dt>
                  <dd className="font-medium text-neutral-900 break-words">{v}</dd>
                </div>
              ))}
              {item.secret && (
                <div className="grid grid-cols-[8.5rem_1fr] items-center gap-3">
                  <dt className="text-neutral-500">{item.secret.label}</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-neutral-100 px-2.5 py-1 font-mono text-sm font-semibold tracking-widest text-neutral-900">{code ?? "••• •••"}</span>
                    {!code && (
                      <button
                        type="button"
                        onClick={showCode}
                        disabled={revealing}
                        className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium hover:bg-neutral-50 disabled:opacity-60"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden /> {revealing ? "Loading…" : "Show"}
                      </button>
                    )}
                  </dd>
                </div>
              )}
            </dl>
            {item.secret && !code && !codeError && <p className="mt-2 text-xs text-neutral-500">Showing the code is recorded in the audit log.</p>}
            {codeError && <p role="alert" className="mt-2 text-xs text-rose-700">The code is not available for this payment.</p>}

            <div className="mt-6 border-t border-neutral-100 pt-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-neutral-900">{item.request}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-neutral-500"><SolidChip tone="warning">{item.kind}</SolidChip> {item.waitingDays === 0 ? "New today" : `${item.waitingDays} day${item.waitingDays === 1 ? "" : "s"} waiting`}</p>
                </div>
                <Link href={item.href} className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 hover:underline">Open page <ArrowUpRight className="w-3.5 h-3.5" aria-hidden /></Link>
              </div>

              {item.alert && (
                <div className="mt-4 grid grid-cols-[8.5rem_1fr] gap-3 text-sm">
                  <span className="flex items-center gap-1.5 text-neutral-500"><TriangleAlert className="w-3.5 h-3.5 text-amber-500" aria-hidden /> Alert</span>
                  <span className="font-medium text-neutral-900">{item.alert}</span>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {item.actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => onAct(item, a)}
                  className={cn("inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors", a.tone === "approve" ? "bg-neutral-900 text-white hover:bg-neutral-700" : a.tone === "danger" ? "border border-rose-200 text-rose-700 hover:bg-rose-50" : "border border-neutral-200 hover:bg-neutral-50")}
                >
                  {a.tone === "approve" ? <Check className="w-4 h-4" aria-hidden /> : a.tone === "danger" ? <X className="w-4 h-4" aria-hidden /> : null}{a.label}
                </button>
              ))}
            </div>
          </>
        )}

        {tab === "Documents" && (
          <div className="mt-5">
            {item.documents.length === 0 ? (
              <p className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">No documents are attached to this request.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3">
                {item.documents.map((d) => (
                  <li key={d} className="rounded-xl border border-neutral-200 p-3">
                    <span className="flex h-20 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400"><FileText className="w-8 h-8" aria-hidden /></span>
                    <p className="mt-2 text-xs font-medium text-neutral-800 break-words">{d}</p>
                    <p className="text-[11px] text-neutral-400">Preview not available in demo</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "Activity" && (
          <div className="mt-5">
            {activity.length === 0 ? (
              <p className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">No activity yet for this request.</p>
            ) : (
              <ol className="space-y-4">
                {activity.map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="mt-1.5 w-2 h-2 shrink-0 rounded-full bg-neutral-900" />
                    <div>
                      <p className="text-sm text-neutral-900"><strong className="font-semibold">{a.action}</strong>: {a.target}</p>
                      <p className="text-xs text-neutral-500">{a.actor} · {formatDateTime(a.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
