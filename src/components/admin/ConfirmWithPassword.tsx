"use client";

import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import AdminModal from "@/components/admin/AdminModal";
import { cn, formatMoney } from "@/lib/utils";
import type { MoneyResult } from "@/lib/finance";

export interface ConfirmRequest {
  title: string;
  description?: string;
  /** What is about to happen, shown as label and value so nothing is approved without looking at it. */
  lines: [string, string][];
  confirmLabel: string;
  tone?: "approve" | "danger";
  /** For actions with an amount, such as paying a wallet out. The amount can never be more than `max`. */
  amount?: { label: string; max: number; initial: number };
  /** Runs the action with the password, and the amount when there is one. */
  run: (password: string, amount?: number) => Promise<MoneyResult>;
}

interface Props {
  request: ConfirmRequest | undefined;
  onClose: () => void;
  /** Called when the action was tried and the password was right, with how it ended. */
  onFinished: (result: MoneyResult, request: ConfirmRequest) => void;
}

const wrongText: Partial<Record<MoneyResult, string>> = {
  "wrong-password": "That password is not right.",
  locked: "Too many wrong passwords. Your account is locked for 15 minutes.",
  insufficient: "The wallet does not hold that much any more. Check the amount.",
  invalid: "Check the amount and try again.",
};

function PasswordForm({ request, onClose, onFinished }: { request: ConfirmRequest; onClose: () => void; onFinished: Props["onFinished"] }) {
  const [password, setPassword] = useState("");
  const [amount, setAmount] = useState(request.amount ? String(request.amount.initial) : "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = request.amount ? Number(amount) : undefined;
    if (request.amount && (!Number.isFinite(value) || (value ?? 0) <= 0)) return setError("Enter an amount above zero.");
    if (request.amount && (value ?? 0) > request.amount.max) return setError(`The wallet holds ${formatMoney(request.amount.max)}. Enter that or less.`);
    if (!password) return setError("Enter your password to continue.");
    setError("");
    startTransition(async () => {
      const result = await request.run(password, value);
      setPassword("");
      const text = wrongText[result];
      if (text) setError(text);
      else onFinished(result, request);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
        {request.lines.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5 text-sm">
            <dt className="text-slate-500">{k}</dt>
            <dd className="break-words font-medium text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>

      {request.amount && (
        <div>
          <label htmlFor="confirm-amount" className="mb-1 block text-sm font-medium text-slate-700">{request.amount.label}</label>
          <input
            id="confirm-amount"
            type="number"
            inputMode="decimal"
            min="1"
            max={request.amount.max}
            step="1"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setError(""); }}
            disabled={pending}
            data-autofocus
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
          />
        </div>
      )}

      <div>
        <label htmlFor="confirm-password" className="mb-1 flex items-center gap-1.5 text-sm font-medium text-slate-700"><Lock className="h-3.5 w-3.5" aria-hidden /> Your password</label>
        <input
          id="confirm-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => { setPassword(e.target.value); setError(""); }}
          disabled={pending}
          data-autofocus={request.amount ? undefined : true}
          aria-invalid={!!error}
          aria-describedby={error ? "confirm-error" : "confirm-hint"}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
        />
        {error ? <p id="confirm-error" role="alert" className="mt-1.5 text-sm text-rose-600">{error}</p> : <p id="confirm-hint" className="mt-1.5 text-xs text-slate-500">Money only moves after you confirm with the password you sign in with.</p>}
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={onClose} disabled={pending} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
        <button type="submit" disabled={pending} className={cn("rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60", request.tone === "danger" ? "bg-rose-600 hover:bg-rose-700" : "bg-indigo-600 hover:bg-indigo-700")}>
          {pending ? "Checking…" : request.confirmLabel}
        </button>
      </div>
    </form>
  );
}

/** Asks the admin for their password before money moves. The password field is cleared after every try and when the popup closes. */
export default function ConfirmWithPassword({ request, onClose, onFinished }: Props) {
  return (
    <AdminModal open={request !== undefined} onClose={onClose} size="sm" title={request?.title ?? "Confirm"} description={request?.description}>
      {request && <PasswordForm request={request} onClose={onClose} onFinished={onFinished} />}
    </AdminModal>
  );
}
