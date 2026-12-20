import { Suspense } from "react";
import Link from "next/link";
import { BadgeCheck, Clock, ShieldAlert, XCircle } from "lucide-react";
import { receiptTitles, type ReceiptStatus } from "@/lib/receipts";
import { cn, formatMoney } from "@/lib/utils";
import { getReceiptByToken, receiptStatus } from "@/server/receipts";

export const metadata = { title: "Verify a receipt | eFarm", robots: { index: false, follow: false } };

const tone: Record<ReceiptStatus["tone"], { box: string; icon: typeof BadgeCheck }> = {
  ok: { box: "bg-primary-50 text-primary-900 border-primary-200", icon: BadgeCheck },
  wait: { box: "bg-amber-50 text-amber-900 border-amber-200", icon: Clock },
  bad: { box: "bg-rose-50 text-rose-900 border-rose-200", icon: XCircle },
};

/** The first name and the first letter of the rest, so the page proves who it is for without exposing the whole name. */
const maskName = (name: string): string => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest.map((p) => `${p[0]}.`).join(" ")}` : first;
};
const maskEmail = (email: string): string => {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}•••@${domain}`;
};

const when = (iso: string): string => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Kigali" }).format(new Date(iso));

async function Result({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const receipt = await getReceiptByToken(token).catch(() => undefined);

  if (!receipt) {
    return (
      <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" aria-hidden />
        <h1 className="mt-3 text-xl font-bold text-rose-900">We cannot verify this receipt</h1>
        <p className="mt-2 text-sm text-rose-800">There is no eFarm receipt for this code. If you were given a PDF, it may be fake or the link may be mistyped. Ask the sender to send you the receipt again from their eFarm account.</p>
      </div>
    );
  }

  const status = await receiptStatus(receipt);
  const { icon: Icon, box } = tone[status.tone];
  const d = receipt.data;

  return (
    <article className="space-y-5">
      <div className="rounded-3xl bg-white p-6 shadow-soft">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700"><BadgeCheck className="h-4 w-4" aria-hidden /> Real eFarm receipt</p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{receiptTitles[receipt.kind]}</h1>
        <p className="font-mono text-sm text-neutral-500">{receipt.number}</p>

        <div className={cn("mt-5 flex items-start gap-3 rounded-2xl border p-4", box)}>
          <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="text-sm font-semibold">Status now: {status.label}</p>
            {status.detail && <p className="mt-0.5 text-sm">{status.detail}</p>}
          </div>
        </div>

        <dl className="mt-5 divide-y divide-neutral-100 text-sm">
          {([
            ["Issued", when(receipt.created_at)],
            ["Issued to", `${maskName(d.issuedTo.name)} (${maskEmail(d.issuedTo.email)})`],
            ["Reference", d.reference],
            ["For", d.description],
            ...(d.paidWith ? [["Paid with", d.paidWith] as [string, string]] : []),
          ] as [string, string][]).map(([k, v]) => (
            <div key={k} className="grid grid-cols-3 gap-3 py-2.5"><dt className="text-neutral-500">{k}</dt><dd className="col-span-2 break-words font-medium">{v}</dd></div>
          ))}
        </dl>

        <ul className="mt-4 space-y-2 border-t border-neutral-100 pt-4 text-sm">
          {d.lines.map((l) => (
            <li key={l.label} className="flex justify-between"><span className="text-neutral-600">{l.label}</span><span>{l.amount < 0 ? `- ${formatMoney(Math.abs(l.amount))}` : formatMoney(l.amount)}</span></li>
          ))}
          <li className="flex justify-between border-t border-neutral-100 pt-2 text-base font-bold"><span>{d.totalLabel}</span><span className="text-primary-700">{formatMoney(d.total)}</span></li>
        </ul>
        <p className="mt-4 text-xs text-neutral-500">When it was issued: {d.statusAtIssue}.</p>
      </div>
      <p className="text-center text-xs text-neutral-500">Check that the receipt number and the amount above match your PDF. <Link href="/" className="font-semibold text-primary-700 underline">eFarm</Link></p>
    </article>
  );
}

export default function VerifyReceiptPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-neutral-100" aria-busy="true" />}>
        <Result params={params} />
      </Suspense>
    </div>
  );
}
