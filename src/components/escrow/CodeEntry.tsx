"use client";

import { useId, useState } from "react";
import { KeyRound } from "lucide-react";
import { MAX_CODE_ATTEMPTS } from "@/data/escrow";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin";

/** The seller types the confirmation code the buyer gave them. A correct code releases the payment to the seller's wallet. */
export default function CodeEntry({ orderId, className }: { orderId: string; className?: string }) {
  const submitCode = useAdminStore((s) => s.submitCode);
  const tries = useAdminStore((s) => s.attempts[orderId] ?? 0);

  const inputId = useId();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | undefined>();

  const locked = tries >= MAX_CODE_ATTEMPTS;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) {
      setMessage({ ok: false, text: "Enter the 6-digit code from the buyer." });
      return;
    }
    const result = submitCode(orderId, value);
    const left = MAX_CODE_ATTEMPTS - (tries + 1);
    if (result === "wrong") setMessage({ ok: false, text: `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.` });
    else if (result === "unavailable") setMessage({ ok: false, text: "This payment is no longer waiting for a code." });
    setValue("");
  };

  if (locked) return <p className={cn("text-xs font-medium text-rose-700", className)}>Locked after {MAX_CODE_ATTEMPTS} wrong codes. An admin will review it.</p>;

  return (
    <form onSubmit={submit} noValidate className={className}>
      <label className="sr-only" htmlFor={inputId}>Confirmation code for order {orderId}</label>
      <div className="flex items-center gap-2">
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input
            id={inputId}
            value={value}
            onChange={(e) => { setValue(e.target.value); setMessage(undefined); }}
            inputMode="numeric"
            autoComplete="off"
            placeholder="000-000"
            maxLength={7}
            className="w-32 rounded-full border border-neutral-200 py-2.5 md:py-1.5 pl-8 pr-3 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <button type="submit" className="rounded-full bg-primary-600 px-4 py-2.5 md:px-3.5 md:py-1.5 text-xs font-semibold text-white hover:bg-primary-700">Release</button>
      </div>
      {message && <p role="status" className={cn("mt-1.5 text-xs font-medium", message.ok ? "text-primary-700" : "text-rose-700")}>{message.text}</p>}
    </form>
  );
}
