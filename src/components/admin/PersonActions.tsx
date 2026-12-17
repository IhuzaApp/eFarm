"use client";

import { Ban, Check, RotateCcw, X } from "lucide-react";
import { setSellerStatusAction, setUserStatusAction } from "@/app/actions/adminData";
import { setVetStatusAction } from "@/app/actions/registry";
import { RowAction } from "@/components/admin/ui";
import { useAdminAction } from "@/components/admin/useAdminAction";
import type { AdminActionResult } from "@/types/adminData";

interface Props {
  /** Which record the buttons change. */
  kind: "vet" | "seller" | "user";
  /** A user ID for vets and users, a seller ID for sellers. */
  id: string;
  status: "pending" | "active" | "verified" | "suspended" | "rejected";
  /** Admins and yourself can't be changed. */
  locked?: boolean;
}

/** Approve, reject, suspend and reopen for one person, using the same server actions as the lists. */
export default function PersonActions({ kind, id, status, locked }: Props) {
  const { run, pending, problem } = useAdminAction();
  if (locked) return null;

  const set = (next: "pending" | "active" | "verified" | "suspended" | "rejected") =>
    run(id, async (): Promise<AdminActionResult> => {
      if (kind === "seller") return setSellerStatusAction(id, next);
      if (kind === "user") return setUserStatusAction(id, next);
      const ok = await setVetStatusAction(id, next as "active" | "pending" | "suspended" | "rejected");
      return ok ? { ok: true } : { ok: false, message: "That could not be changed." };
    });

  // Sellers are "verified", everyone else "active".
  const good = kind === "seller" ? "verified" : "active";
  const isGood = status === good;

  return (
    <div>
      <div className={`flex flex-wrap gap-2 ${pending ? "pointer-events-none opacity-60" : ""}`}>
        {status === "pending" && (<>
          <RowAction tone="approve" icon={Check} label={kind === "seller" ? "Verify" : "Approve"} onClick={() => set(good)} />
          <RowAction tone="danger" icon={X} label="Reject" onClick={() => set("rejected")} />
        </>)}
        {isGood && <RowAction tone="danger" icon={Ban} label="Suspend" onClick={() => set("suspended")} />}
        {status === "suspended" && <RowAction tone="approve" icon={RotateCcw} label="Reinstate" onClick={() => set(good)} />}
        {status === "rejected" && <RowAction icon={RotateCcw} label="Reopen" onClick={() => set("pending")} />}
      </div>
      {problem && <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{problem.message}</p>}
    </div>
  );
}
