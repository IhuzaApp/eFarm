import { CheckCircle2, CircleDashed, Clock, Hourglass, ShieldAlert, XCircle } from "lucide-react";
import { formatDateRange, stockTotal, verificationLabels } from "@/lib/farm";
import { cn } from "@/lib/utils";
import type { FarmListing, ListingType, VerificationStatus } from "@/types/farm";

const typeStyles: Record<ListingType, { label: string; className: string }> = {
  individual: { label: "Individual", className: "bg-white/95 text-primary-700" },
  batch: { label: "Batch", className: "bg-primary-600 text-white" },
  upcoming: { label: "Upcoming", className: "bg-accent-500 text-white" },
};

export function ListingTypeBadge({ type, className }: { type: ListingType; className?: string }) {
  const s = typeStyles[type];
  return <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", s.className, className)}>{s.label}</span>;
}

const verificationStyles: Record<VerificationStatus, { className: string; icon: typeof CheckCircle2 }> = {
  verified: { className: "bg-primary-100 text-primary-700", icon: CheckCircle2 },
  pending: { className: "bg-amber-100 text-amber-700", icon: Clock },
  unverified: { className: "bg-neutral-100 text-neutral-600", icon: CircleDashed },
  rejected: { className: "bg-rose-100 text-rose-700", icon: XCircle },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { className, icon: Icon } = verificationStyles[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", className)}>
      <Icon className="w-3.5 h-3.5" aria-hidden /> {verificationLabels[status]}
    </span>
  );
}

/** Clearly separates stock that exists now from stock that is only expected or confirmed for a future date. */
export function AvailabilityBadge({ listing, className }: { listing: FarmListing; className?: string }) {
  if (listing.type === "upcoming") {
    const confirmed = listing.availability === "confirmed";
    return (
      <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", confirmed ? "bg-primary-100 text-primary-700" : "bg-amber-100 text-amber-700", className)}>
        {confirmed ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> : <Hourglass className="w-3.5 h-3.5" aria-hidden />}
        {confirmed ? "Confirmed" : "Expected"} {formatDateRange(listing.expectedDate, listing.expectedLatestDate)}
      </span>
    );
  }

  let label = "Available now";
  let tone = "bg-primary-100 text-primary-700";

  if (listing.type === "individual") {
    if (listing.sold) { label = "Sold"; tone = "bg-neutral-100 text-neutral-600"; }
  } else {
    const { available } = listing.stock;
    const total = stockTotal(listing.stock);
    if (available < listing.minOrder) { label = "Sold out"; tone = "bg-neutral-100 text-neutral-600"; }
    else if (available / total < 0.25) { label = "Low stock"; tone = "bg-amber-100 text-amber-700"; }
    else { label = "In stock"; }
  }

  return <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", tone, className)}>{label}</span>;
}

export function SampleDataNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-amber-50 text-amber-800 px-4 py-3 text-sm">
      <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
