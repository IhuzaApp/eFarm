"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decidePayoutAction, resolveOrderPaymentAction } from "@/app/actions/finance";
import { setListingStatusAction, setRecordVerificationAction, setSellerStatusAction } from "@/app/actions/adminData";
import { setAnimalVerificationAction, setVetStatusAction } from "@/app/actions/registry";
import ConfirmWithPassword, { type ConfirmRequest } from "@/components/admin/ConfirmWithPassword";
import ChartsCanvas from "@/components/admin/workspace/ChartsCanvas";
import DetailPanel from "@/components/admin/workspace/DetailPanel";
import QueuePanel, { type KindFilter } from "@/components/admin/workspace/QueuePanel";
import { buildQueue, passwordHandlers, queueKinds, type QueueAction, type QueueHandler, type QueueItem, type QueueKind } from "@/lib/adminQueue";
import { cn } from "@/lib/utils";
import type { AdminStats, AuditEntry } from "@/types/adminData";

/** Server actions for the queue items that live in the database and need no password. Each says whether it changed something, and why not. */
const runHandler = async (handler: QueueHandler, refId: string): Promise<{ ok: boolean; message?: string }> => {
  switch (handler) {
    case "verify-animal": return setAnimalVerificationAction(refId, "verified");
    case "reject-animal": return setAnimalVerificationAction(refId, "rejected");
    case "approve-vet": return { ok: await setVetStatusAction(refId, "active") };
    case "reject-vet": return { ok: await setVetStatusAction(refId, "rejected") };
    case "verify-seller": return setSellerStatusAction(refId, "verified");
    case "reject-seller": return setSellerStatusAction(refId, "rejected");
    case "approve-listing": return setListingStatusAction(refId, "active");
    case "remove-listing": return setListingStatusAction(refId, "removed");
    case "verify-record": case "reject-record": {
      const [source, id] = refId.split(":");
      return setRecordVerificationAction(source, id, handler === "verify-record" ? "verified" : "rejected");
    }
    default: return { ok: false };
  }
};

/** Money handlers run with the admin's password. */
const runMoneyHandler = (handler: QueueHandler, refId: string, password: string) => {
  switch (handler) {
    case "release-payment": return resolveOrderPaymentAction(refId, "release", password);
    case "refund-payment": return resolveOrderPaymentAction(refId, "refund", password);
    case "approve-payout": return decidePayoutAction(refId, "approve", password);
    default: return decidePayoutAction(refId, "reject", password);
  }
};

/**
 * The charts fill the whole page. The queue floats over it on the left and can be minimized or expanded,
 * and a detail panel slides in on the right only while an item is selected.
 */
export default function AdminOverview({ serverItems, stats, audit }: { serverItems: QueueItem[]; stats: AdminStats; audit: AuditEntry[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [selectedKey, setSelectedKey] = useState<string | undefined>();
  const [kind, setKind] = useState<KindFilter>("All");
  const [queueOpen, setQueueOpen] = useState(true);
  const [failed, setFailed] = useState<string | undefined>();
  const [confirm, setConfirm] = useState<ConfirmRequest | undefined>();
  const [onDone, setOnDone] = useState<(() => void) | undefined>();

  const queue = buildQueue(serverItems);
  const counts = Object.fromEntries([["All", queue.length], ...queueKinds.map((k) => [k, queue.filter((i) => i.kind === k).length])]) as Record<KindFilter, number>;
  const waiting = Object.fromEntries(queueKinds.map((k) => [k, counts[k]])) as Record<QueueKind, number>;
  const visible = queue.filter((i) => kind === "All" || i.kind === kind);
  const selected = queue.find((i) => i.key === selectedKey);

  const act = (item: QueueItem, action: QueueAction) => {
    const next = visible.find((i) => i.key !== item.key);
    setFailed(undefined);
    if (action.handler && item.refId) {
      const { handler, refId } = { handler: action.handler, refId: item.refId };
      if (passwordHandlers.includes(handler)) {
        setConfirm({
          title: action.label,
          description: "Confirm with your password. Nothing changes until you do.",
          lines: [["Item", item.title], ["For", item.subtitle], ["Amount", item.stat]],
          confirmLabel: action.label,
          tone: action.tone === "danger" ? "danger" : "approve",
          run: (password) => runMoneyHandler(handler, refId, password),
        });
        setOnDone(() => () => setSelectedKey(next?.key));
        return;
      }
      startTransition(async () => {
        const done = await runHandler(handler, refId);
        if (!done.ok) setFailed(done.message ?? `${item.title} could not be updated. It may already have been handled.`);
        else setSelectedKey(next?.key);
        router.refresh();
      });
      return;
    }
  };

  return (
    <div className="relative flex flex-col gap-4 xl:block xl:h-[calc(100vh-2rem)]">
      <h1 className="sr-only">Admin overview</h1>

      <div className={cn("z-10 flex flex-col xl:absolute xl:left-4 xl:top-4", queueOpen ? "xl:bottom-4 xl:w-[22rem]" : "items-start")}>
        <QueuePanel
          items={visible}
          selectedKey={selected?.key}
          onSelect={(key) => setSelectedKey(key === selectedKey ? undefined : key)}
          kind={kind}
          onKind={setKind}
          counts={counts}
          open={queueOpen}
          onToggle={() => setQueueOpen(!queueOpen)}
        />
      </div>

      <ChartsCanvas waiting={waiting} stats={stats} className={cn("xl:h-full", queueOpen ? "xl:pl-[25rem]" : "xl:pt-[4.5rem]", selected && "xl:pr-[26rem]")} />

      {failed && <p role="alert" className="z-20 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700 shadow-md xl:absolute xl:bottom-4 xl:left-1/2 xl:-translate-x-1/2">{failed}</p>}

      <ConfirmWithPassword
        request={confirm}
        onClose={() => setConfirm(undefined)}
        onFinished={(result) => {
          setConfirm(undefined);
          if (result === "done") onDone?.();
          else setFailed("That could not be completed. It may already have been handled.");
          router.refresh();
        }}
      />

      {selected && (
        <div className="z-10 flex flex-col xl:absolute xl:bottom-4 xl:right-4 xl:top-4 xl:w-[24rem]">
          <DetailPanel key={selected.key} item={selected} audit={audit} onAct={act} onClose={() => setSelectedKey(undefined)} />
        </div>
      )}
    </div>
  );
}
