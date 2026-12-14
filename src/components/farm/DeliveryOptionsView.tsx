import { Clock, MapPin, Store, Truck } from "lucide-react";
import { deliveryLabels } from "@/lib/farm";
import { formatMoney } from "@/lib/utils";
import type { DeliveryConfig, DeliveryMethod } from "@/types/farm";

const icons: Record<DeliveryMethod, typeof Truck> = { platform: Truck, seller: Store, pickup: MapPin };

export default function DeliveryOptionsView({ config }: { config: DeliveryConfig }) {
  const enabled = (Object.keys(config) as DeliveryMethod[]).filter((m) => config[m].enabled);

  if (enabled.length === 0) {
    return <p className="text-sm text-neutral-500">This seller has not set up delivery or pickup yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {enabled.map((m) => {
        const o = config[m];
        const Icon = icons[m];
        return (
          <li key={m} className="flex gap-3 rounded-2xl bg-neutral-50 p-4">
            <span className="w-10 h-10 rounded-2xl bg-white shadow-soft flex items-center justify-center text-primary-600 shrink-0"><Icon className="w-5 h-5" aria-hidden /></span>
            <div className="min-w-0">
              <p className="font-semibold">{deliveryLabels[m].title} <span className="font-normal text-neutral-500">· {o.fee > 0 ? `${formatMoney(o.fee)}${m === "platform" ? " (estimate)" : ""}` : "Free"}</span></p>
              <p className="text-sm text-neutral-600">{deliveryLabels[m].blurb}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-neutral-500">
                {m !== "pickup" && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" aria-hidden /> About {o.leadTimeDays} day{o.leadTimeDays === 1 ? "" : "s"}</span>}
                {o.areas.length > 0 && <span>Areas: {o.areas.join(", ")}</span>}
              </p>
              {o.notes && <p className="mt-1 text-xs text-neutral-500">{o.notes}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
