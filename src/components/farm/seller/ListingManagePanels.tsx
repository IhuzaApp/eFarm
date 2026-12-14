"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import DeliveryOptionsEditor from "@/components/farm/seller/DeliveryOptionsEditor";
import HealthDocsUpload, { emptyDraftHealth } from "@/components/farm/seller/HealthDocsUpload";
import type { DeliveryConfig, DraftHealth } from "@/types/farm";

export function DeliverySettings({ initial }: { initial: DeliveryConfig }) {
  const [config, setConfig] = useState(initial);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const save = () => {
    if (!Object.values(config).some((o) => o.enabled)) return setError("Offer at least one delivery or pickup method.");
    setError("");
    // Demo only: the real flow saves delivery settings through the backend.
    setSaved(true);
  };

  return (
    <div>
      <DeliveryOptionsEditor value={config} onChange={(c) => { setConfig(c); setSaved(false); setError(""); }} />
      {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} className="rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors">Save delivery options</button>
        {saved && <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary-700"><Check className="w-4 h-4" aria-hidden /> Applied in this view (demo only, not saved)</p>}
      </div>
    </div>
  );
}

export function HealthUploadPanel() {
  const [draft, setDraft] = useState<DraftHealth>(emptyDraftHealth);
  const [submitted, setSubmitted] = useState(false);
  const count = draft.vaccinations.length + draft.certificates.length;

  return (
    <div>
      <HealthDocsUpload value={draft} onChange={(d) => { setDraft(d); setSubmitted(false); }} />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" disabled={count === 0} onClick={() => setSubmitted(true)} className="rounded-full bg-primary-600 text-white px-6 py-2.5 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">Submit for verification</button>
        {submitted && <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary-700"><Check className="w-4 h-4" aria-hidden /> {count} record{count === 1 ? "" : "s"} ready, pending verification (demo only, not sent)</p>}
      </div>
    </div>
  );
}
