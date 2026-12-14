"use client";

import { ErrorState } from "@/components/farm/StateViews";

export default function FarmError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <ErrorState title="We couldn't load this listing" onRetry={reset} />
    </div>
  );
}
