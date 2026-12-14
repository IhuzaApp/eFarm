const steps = [
  { n: "1", title: "Browse & filter", text: "Search pets or farm animals by type, breed, price and location." },
  { n: "2", title: "Check the records", text: "Review vaccination and health records before you decide." },
  { n: "3", title: "Send a request", text: "Request to buy, adopt or pre-order, and pick your delivery and date. No payment needed yet." },
  { n: "4", title: "Meet & transfer", text: "Complete the verified ownership transfer." },
  { n: "5", title: "Manage their life", text: "Track vaccines, vet visits, batches and records forever." },
];

export default function HowItWorks() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
      <h2 className="text-2xl font-bold">How PetConnect works</h2>
      <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <li key={s.n} className="rounded-3xl bg-primary-50 p-6">
            <span className="w-10 h-10 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center">{s.n}</span>
            <h3 className="mt-4 font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm text-neutral-600">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
