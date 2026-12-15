import Link from "next/link";
import { PawPrint } from "lucide-react";

export default function AuthCard({ title, subtitle, footer, children, wide = false }: { title: string; subtitle: string; footer: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`${wide ? "max-w-4xl" : "max-w-md"} mx-auto px-4 py-8 sm:py-12`}>
      <div className={`bg-white rounded-[2rem] shadow-soft p-5 sm:p-8 ${wide ? "lg:p-12" : ""}`}>
        <Link href="/" className="inline-flex w-12 h-12 rounded-2xl bg-primary-600 text-white items-center justify-center" aria-label="eFarm home">
          <PawPrint className="w-6 h-6" />
        </Link>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="text-neutral-600 mt-1">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-6 text-center text-sm text-neutral-600">{footer}</p>
    </div>
  );
}

export function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">{label}</label>
      {children}
      {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}

export const inputClass =
  "w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";
