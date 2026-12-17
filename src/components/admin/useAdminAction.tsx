"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdminActionResult } from "@/types/adminData";

/** Runs an admin action, refreshes the page when it finishes and keeps the reason when it is refused, so it can be shown on the row. */
export function useAdminAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<{ id: string; message: string } | undefined>();

  const run = (id: string, action: () => Promise<AdminActionResult>) => {
    setProblem(undefined);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setProblem({ id, message: result.message });
      router.refresh();
    });
  };

  return { run, pending, problem };
}

/** The reason an action was refused, shown under the row it was for. */
export function RowProblem({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="bg-rose-50 px-4 py-3 text-sm text-rose-800"><p role="alert">{message}</p></td>
    </tr>
  );
}
