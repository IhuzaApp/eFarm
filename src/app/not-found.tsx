import { EmptyState } from "@/components/farm/StateViews";

export const metadata = { title: "Not found | eFarm" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <EmptyState emoji="🔎" title="We couldn't find that page" text="The link may be old, or the listing may have been removed." action={{ href: "/marketplace", label: "Browse animals" }} />
    </div>
  );
}
