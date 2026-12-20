import { Lock } from "lucide-react";
import { Card } from "@/components/dashboard/ui";

/** The privacy note. It is always on, so there is nothing to change here. */
export function PrivacyCard() {
  return (
    <Card title="Privacy">
      <div className="flex items-start gap-3 rounded-2xl bg-primary-50 p-4">
        <Lock className="w-5 h-5 text-primary-700 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Approximate location only</p>
          <p className="text-sm text-neutral-600">Public listings and profiles show your city or region, never your home address. This is always on to protect pets and owners.</p>
        </div>
      </div>
    </Card>
  );
}
