import Link from "next/link";
import { ArrowLeft, PawPrint } from "lucide-react";
import HidePublicChrome from "@/components/layout/HidePublicChrome";

/**
 * Sign-in and sign-up screens. On a phone each one is a full screen of its own (no header, footer or tab bar): a back button,
 * a centred title, pill-shaped fields, and the other way in pinned to the bottom. From tablets up it is the same content
 * in a soft card in the middle of the page. With `split`, laptops and larger screens get a green brand panel on the left and
 * the form filling the right side instead of a card, so a long form is not squeezed into a narrow column.
 */
export default function AuthCard({ title, subtitle, footer, children, wide = false, split = false, back = "/" }: { title: string; subtitle: string; footer: React.ReactNode; children: React.ReactNode; wide?: boolean; split?: boolean; back?: string }) {
  return (
    <div className={`bg-[radial-gradient(60rem_40rem_at_50%_-10%,var(--color-primary-50),transparent)] ${split ? "min-h-dvh lg:flex lg:bg-none lg:bg-white" : "sm:min-h-[calc(100dvh-4rem)]"}`}>
      {split && (
        <aside aria-hidden className="relative hidden shrink-0 flex-col justify-center overflow-hidden bg-primary-600 px-12 text-white lg:flex lg:w-[24rem] xl:w-[28rem]">
          <span className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-white/10" />
          <span className="absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-white/10" />
          <span className="absolute bottom-24 left-10 h-24 w-24 rounded-full bg-white/10" />
          <div className="relative">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white/15"><PawPrint className="h-9 w-9" /></span>
            <p className="mt-6 text-5xl font-extrabold tracking-tight">eFarm</p>
            <p className="mt-4 max-w-xs text-lg text-primary-50">Buy, adopt and care for pets and farm animals, with verified sellers, licensed vets and a health record for life.</p>
          </div>
        </aside>
      )}

      <div className={split ? "lg:flex lg:flex-1 lg:items-center" : ""}>
        <div className={`${wide ? "max-w-4xl" : split ? "max-w-md lg:max-w-3xl" : "max-w-md"} mx-auto         flex min-h-dvh flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:justify-center sm:px-4 sm:py-12 ${split ? "lg:w-full lg:px-12 lg:py-8" : "sm:min-h-[calc(100dvh-4rem)]"}`}>
                  <HidePublicChrome mode={split ? "all" : "auth"} />
          <Link href={back} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-soft hover:bg-neutral-50 sm:hidden">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>

          <div className={`my-auto py-6 sm:my-0 sm:rounded-[2rem] sm:bg-white sm:px-10 sm:py-10 sm:shadow-lift ${wide ? "lg:px-12 lg:py-12" : ""} ${split ? "lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none" : ""}`}>
            <div className={`text-center ${split ? "lg:text-left" : ""}`}>
              <Link href="/" className={`mx-auto hidden h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white sm:flex ${split ? "lg:hidden" : ""}`} aria-label="eFarm home">
                <PawPrint className="h-6 w-6" />
              </Link>
              <h1 className="text-3xl font-bold tracking-tight sm:mt-5 lg:mt-0">{title}</h1>
              <p className={`mx-auto mt-2 max-w-xs text-sm text-neutral-600 sm:max-w-sm ${split ? "lg:mx-0 lg:max-w-none" : ""}`}>{subtitle}</p>
            </div>
            <div className="mt-8">{children}</div>
          </div>

          <p className={`mt-4 text-center text-sm text-neutral-600 sm:mt-8 ${split ? "lg:mt-6 lg:text-left" : ""}`}>{footer}</p>
        </div>
      </div>
    </div>
  );
}

export function Field({ id, label, error, children, className }: { id: string; label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block px-1 text-sm font-medium text-neutral-700">{label}</label>
      {children}
      {error && <p role="alert" className="mt-1 px-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}

export const inputClass =
  "w-full rounded-full border border-neutral-200 bg-white px-5 py-3.5 text-sm shadow-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent";

/** The main button on every sign-in and sign-up form. */
export const primaryButton =
  "w-full rounded-full bg-primary-600 py-3.5 font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:opacity-60";
