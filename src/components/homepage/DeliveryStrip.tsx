import { CalendarCheck, MapPin, Store, Truck } from "lucide-react";
import { deliveryLabels } from "@/lib/farm";

const methods = [
  { key: "platform", icon: Truck, tint: "bg-primary-100 text-primary-700" },
  { key: "seller", icon: Store, tint: "bg-sky-100 text-sky-700" },
  { key: "pickup", icon: MapPin, tint: "bg-accent-100 text-accent-700" },
] as const;

export default function DeliveryStrip() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
      <div className="rounded-[2rem] bg-primary-50 p-8 sm:p-10">
        <h2 className="text-2xl font-bold">Get your animal your way</h2>
        <p className="mt-1 text-neutral-600">Farm and livestock listings offer three ways to receive your animals. Pick one at checkout and tell the seller when you want them.</p>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {methods.map(({ key, icon: Icon, tint }) => (
            <li key={key} className="bg-white rounded-3xl p-5 shadow-soft">
              <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${tint}`}><Icon className="w-5 h-5" aria-hidden /></span>
              <h3 className="mt-3 font-semibold">{deliveryLabels[key].title}</h3>
              <p className="mt-1 text-sm text-neutral-600">{deliveryLabels[key].blurb}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 flex items-center gap-2 text-sm text-neutral-700">
          <CalendarCheck className="w-4 h-4 text-primary-600 shrink-0" aria-hidden /> Pick &ldquo;as soon as possible&rdquo; or a specific date. The seller confirms whether they can meet it.
        </p>
      </div>
    </section>
  );
}
