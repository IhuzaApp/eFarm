import { Check } from "lucide-react";
import { feeExample, paymentSteps, sellerTerms } from "@/lib/seller-terms";
import { defaultSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/utils";

/** What it costs and how a sale becomes money in the wallet, then the full terms. Shown before anyone becomes a seller. */
export default function SellerTerms({ showFullTerms = true, compact = false, feePct = defaultSettings.sellerFeePct }: { showFullTerms?: boolean; compact?: boolean; feePct?: number }) {
  const example = feeExample(feePct);
  // On a small form the details are folded away, with the two facts that matter kept in view.
  if (compact) {
    return (
      <div className="rounded-2xl border border-primary-200 bg-primary-50 p-4 text-sm">
        <p><strong>{feePct}% fee</strong> on each completed sale. You are paid into your wallet after the buyer gives you their confirmation code and you enter it.</p>
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold text-primary-700 hover:underline">Fee example, payment steps and seller terms</summary>
          <div className="mt-3 max-h-80 overflow-y-auto pr-1"><SellerTerms feePct={feePct} /></div>
        </details>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section aria-label="What we charge" className="rounded-3xl bg-primary-50 p-5">
        <h2 className="text-lg font-bold">What we charge</h2>
        <p className="mt-2 text-sm text-neutral-700">
          eFarm keeps <strong>{feePct}%</strong> of each completed sale. There is no sign-up fee and no listing fee.
        </p>
        <p className="mt-2 rounded-2xl bg-white px-4 py-3 text-sm">
          On a sale of <strong>{formatMoney(example.sale)}</strong>, you receive <strong>{formatMoney(example.youReceive)}</strong> and the fee is {formatMoney(example.fee)}.
        </p>
      </section>

      <section aria-label="How you get paid" className="rounded-3xl bg-white p-5 shadow-soft">
        <h2 className="text-lg font-bold">How you get paid</h2>
        <ol className="mt-3 space-y-3">
          {paymentSteps(feePct).map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">{i + 1}</span>
              <p className="text-sm text-neutral-700"><strong className="text-neutral-900">{s.title}.</strong> {s.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
          Once the buyer pays and gives you the confirmation code, you enter it and the money goes to your wallet, where you earn from your sales.
        </p>
      </section>

      {showFullTerms && (
        <details className="rounded-3xl bg-white p-5 shadow-soft">
          <summary className="cursor-pointer text-lg font-bold">Seller terms and conditions</summary>
          <div className="mt-4 space-y-5">
            {sellerTerms(feePct).map((section) => (
              <div key={section.title}>
                <h3 className="font-semibold">{section.title}</h3>
                <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-sm text-neutral-700">
                  {section.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
