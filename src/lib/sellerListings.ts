import type { ListingStatus } from "@/server/dal/sellerListings";

/** How each listing state is shown to its seller, and what it means. */
export const listingStatusInfo: Record<ListingStatus, { label: string; className: string; hint?: string }> = {
  active: { label: "Live", className: "bg-emerald-100 text-emerald-800" },
  pending_review: { label: "Waiting for approval", className: "bg-amber-100 text-amber-800", hint: "The eFarm team is checking this listing. It appears in Explore once it is approved." },
  flagged: { label: "On hold", className: "bg-rose-100 text-rose-800", hint: "This listing is on hold and hidden from buyers while the eFarm team looks at it." },
  removed: { label: "Removed", className: "bg-neutral-200 text-neutral-700", hint: "This listing was removed and is hidden from buyers." },
  sold: { label: "Sold", className: "bg-neutral-200 text-neutral-700" },
  draft: { label: "Draft", className: "bg-neutral-100 text-neutral-600", hint: "This listing is not published yet." },
};
