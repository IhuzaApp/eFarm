"use client";

import { ErrorState } from "@/components/farm/StateViews";

export default function MyFarmError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState title="We couldn't load your farm records" onRetry={reset} />;
}
