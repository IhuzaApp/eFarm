"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { submitCodeAction } from "@/app/actions/escrow";
import { MAX_CODE_ATTEMPTS } from "@/lib/escrow";
import { cn } from "@/lib/utils";

/** The seller types the confirmation code the buyer gave them. The server checks it and, if right, releases the payment. */
export default function CodeEntry({ orderId, failedAttempts, className }: { orderId: string; failedAttempts: number; className?: string }) {
  const router = useRouter();
  const inputId = useId();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | undefined>();
  const [lockedNow, setLockedNow] = useState(false);

  const locked = lockedNow || failedAttempts >= MAX_CODE_ATTEMPTS;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) {
      setMessage({ ok: false, text: "Enter the 6-digit code from the buyer." });
      return;
    }
    startTransition(async () => {
      const result = await submitCodeAction(orderId, value);
      setValue("");
      switch (result.status) {
        case "released":
          setMessage({ ok: true, text: "Code accepted. Payment released to your wallet." });
          break;
        case "wrong":
          setMessage({ ok: false, text: `That code is not right. ${result.remaining} ${result.remaining === 1 ? "try" : "tries"} left.` });
          break;
        case "locked":
          setLockedNow(true);
          setMessage({ ok: false, text: "Too many wrong codes. An admin will review this payment." });
          break;
        case "invalid":
          setMessage({ ok: false, text: "The code is 6 digits." });
          break;
        default:
          setMessage({ ok: false, text: "This payment is no longer waiting for a code." });
      }
      router.refresh();
    });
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
            disabled={pending}
            className="w-32 rounded-full border border-neutral-200 py-2.5 md:py-1.5 pl-8 pr-3 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
          />
        </div>
        <button type="submit" disabled={pending} className="rounded-full bg-primary-600 px-4 py-2.5 md:px-3.5 md:py-1.5 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
          {pending ? "Checking…" : "Release"}
        </button>
      </div>
      {message && <p role="status" className={cn("mt-1.5 text-xs font-medium", message.ok ? "text-primary-700" : "text-rose-700")}>{message.text}</p>}
    </form>
  );
}
