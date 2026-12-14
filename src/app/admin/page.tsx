"use client";

import { useState } from "react";
import ChartsCanvas from "@/components/admin/workspace/ChartsCanvas";
import DetailPanel from "@/components/admin/workspace/DetailPanel";
import QueuePanel, { type KindFilter } from "@/components/admin/workspace/QueuePanel";
import { buildQueue, queueKinds, type QueueAction, type QueueItem, type QueueKind } from "@/lib/adminQueue";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";

/**
 * The charts fill the whole page. The queue floats over it on the left and can be minimized or expanded,
 * and a detail panel slides in on the right only while an item is selected.
 */
export default function AdminOverviewPage() {
  const decisions = useAdminStore((s) => s.decisions);
  const attempts = useAdminStore((s) => s.attempts);
  const decide = useAdminStore((s) => s.decide);
  const releaseEscrow = useAdminStore((s) => s.releaseEscrow);
  const refundEscrow = useAdminStore((s) => s.refundEscrow);

  const [selectedKey, setSelectedKey] = useState<string | undefined>();
  const [kind, setKind] = useState<KindFilter>("All");
  const [queueOpen, setQueueOpen] = useState(true);

  const queue = buildQueue(decisions, attempts);
  const counts = Object.fromEntries([["All", queue.length], ...queueKinds.map((k) => [k, queue.filter((i) => i.kind === k).length])]) as Record<KindFilter, number>;
  const waiting = Object.fromEntries(queueKinds.map((k) => [k, counts[k]])) as Record<QueueKind, number>;
  const visible = queue.filter((i) => kind === "All" || i.kind === kind);
  const selected = queue.find((i) => i.key === selectedKey);

  const act = (item: QueueItem, action: QueueAction) => {
    const next = visible.find((i) => i.key !== item.key);
    if (action.handler && item.orderId) {
      if (action.handler === "release") releaseEscrow(item.orderId, "Admin");
      else refundEscrow(item.orderId);
    } else {
      decide(item.decisionKey, action.value, { action: action.action, target: item.title, area: item.area });
    }
    setSelectedKey(next?.key);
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

      <ChartsCanvas waiting={waiting} className={cn("xl:h-full", queueOpen ? "xl:pl-[25rem]" : "xl:pt-[4.5rem]", selected && "xl:pr-[26rem]")} />

      {selected && (
        <div className="z-10 flex flex-col xl:absolute xl:bottom-4 xl:right-4 xl:top-4 xl:w-[24rem]">
          <DetailPanel key={selected.key} item={selected} onAct={act} onClose={() => setSelectedKey(undefined)} />
        </div>
      )}
    </div>
  );
}
