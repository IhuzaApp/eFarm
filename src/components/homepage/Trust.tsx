import { FileHeart, ShieldCheck, Truck } from "lucide-react";

const items = [
  { icon: ShieldCheck, title: "Verified sellers", text: "Breeders, shelters and farms are reviewed before they can list.", tint: "bg-primary-100 text-primary-700" },
  { icon: FileHeart, title: "Health records you can check", text: "Vaccinations for pets and whole farm batches, clearly marked verified or pending.", tint: "bg-accent-100 text-accent-700" },
  { icon: Truck, title: "Delivery or pickup", text: "Platform delivery, seller delivery or self-pickup, on the date you choose.", tint: "bg-amber-100 text-amber-700" },
];

export default function Trust() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
      <div className="rounded-[2rem] bg-white shadow-soft p-8 sm:p-10">
        <h2 className="text-2xl font-bold">Why PetConnect</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {items.map(({ icon: Icon, title, text, tint }) => (
            <div key={title}>
              <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${tint}`}>
                <Icon className="w-6 h-6" />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-neutral-600">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
