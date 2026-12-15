"use client";

import { useState } from "react";
import { Clock, MapPin, Store, Truck } from "lucide-react";
import { deliveryLabels } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { DeliveryConfig, DeliveryMethod } from "@/types/farm";

const icons: Record<DeliveryMethod, typeof Truck> = { platform: Truck, seller: Store, pickup: MapPin };
const order: DeliveryMethod[] = ["platform", "seller", "pickup"];
const input = "w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

// Commits on blur so trailing commas and spaces survive while typing.
function AreasInput({ value, onCommit }: { value: string[]; onCommit: (areas: string[]) => void }) {
  const [text, setText] = useState(value.join(", "));
  return (
    <input
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onCommit(text.split(",").map((a) => a.trim()).filter(Boolean))}
      placeholder="e.g. Musanze, Kigali"
      aria-label="Delivery areas"
      className={input}
    />
  );
}

interface Props {
  value: DeliveryConfig;
  onChange: (next: DeliveryConfig) => void;
}

export default function DeliveryOptionsEditor({ value, onChange }: Props) {
  const update = (m: DeliveryMethod, patch: Partial<DeliveryConfig[DeliveryMethod]>) =>
    onChange({ ...value, [m]: { ...value[m], ...patch } });

  return (
    <ul className="space-y-3">
      {order.map((m) => {
        const o = value[m];
        const Icon = icons[m];
        return (
          <li key={m} className={cn("rounded-2xl border p-4 transition-colors", o.enabled ? "border-primary-300 bg-primary-50/50" : "border-neutral-200")}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <span className="w-10 h-10 rounded-2xl bg-white shadow-soft flex items-center justify-center text-primary-600 shrink-0"><Icon className="w-5 h-5" aria-hidden /></span>
                <div>
                  <p className="font-semibold">{deliveryLabels[m].title}</p>
                  <p className="text-sm text-neutral-600">{deliveryLabels[m].blurb}</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={o.enabled}
                aria-label={`Offer ${deliveryLabels[m].title}`}
                onClick={() => update(m, { enabled: !o.enabled })}
                className={cn("w-12 h-7 rounded-full p-1 transition-colors shrink-0", o.enabled ? "bg-primary-600" : "bg-neutral-300")}
              >
                <span className={cn("block w-5 h-5 rounded-full bg-white transition-transform", o.enabled && "translate-x-5")} />
              </button>
            </div>

            {o.enabled && m !== "pickup" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-neutral-600">
                  {m === "platform" ? "Estimated fee (RWF)" : "Delivery fee (RWF)"}
                  <input type="number" min={0} step="0.5" value={o.fee} onChange={(e) => update(m, { fee: Math.max(0, Number(e.target.value) || 0) })} className={cn(input, "mt-1")} />
                </label>
                <label className="block text-xs font-semibold text-neutral-600">
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" aria-hidden /> Lead time (days)</span>
                  <input type="number" min={0} value={o.leadTimeDays} onChange={(e) => update(m, { leadTimeDays: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className={cn(input, "mt-1")} />
                </label>
                {m === "seller" && (
                  <div className="block text-xs font-semibold text-neutral-600">
                    Areas you deliver to
                    <div className="mt-1"><AreasInput value={o.areas} onCommit={(areas) => update(m, { areas })} /></div>
                  </div>
                )}
              </div>
            )}
            {o.enabled && m === "pickup" && <p className="mt-3 text-xs text-neutral-500">Buyers see your district only. Your exact address is shared after you confirm an order.</p>}
          </li>
        );
      })}
    </ul>
  );
}
