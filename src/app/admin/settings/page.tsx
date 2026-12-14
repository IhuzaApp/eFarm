"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check } from "lucide-react";
import { AdminPageHeader, DemoNotice, Panel } from "@/components/admin/ui";
import { PLATFORM_FEE_RATE } from "@/data/dashboard";
import { MAX_UPCOMING_DAYS, PREFERRED_DATE_MAX_DAYS } from "@/lib/farm";
import { useAdminStore } from "@/store/admin";

const schema = z.object({
  platformFeePercent: z.number({ message: "Enter a number" }).min(0, "0 to 30").max(30, "0 to 30"),
  maxUpcomingDays: z.number({ message: "Enter a number" }).int("Whole days only").min(7, "7 to 180").max(180, "7 to 180"),
  preferredDateMaxDays: z.number({ message: "Enter a number" }).int("Whole days only").min(30, "30 to 365").max(365, "30 to 365"),
  supportEmail: z.string().min(1, "Email is required").email("Enter a valid email"),
  requireVetVerification: z.boolean(),
  autoApproveVerifiedSellers: z.boolean(),
  maintenanceMode: z.boolean(),
});
type Values = z.infer<typeof schema>;

const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";

function Toggle({ id, label, description, ...rest }: { id: string; label: string; description: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-slate-900">{label}</span>
        <span className="block text-sm text-slate-500">{description}</span>
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" {...rest} />
        <span className="h-6 w-10 rounded-full bg-slate-300 transition-colors peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

export default function AdminSettingsPage() {
  const record = useAdminStore((s) => s.record);
  const [saved, setSaved] = useState(false);

  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      platformFeePercent: PLATFORM_FEE_RATE * 100,
      maxUpcomingDays: MAX_UPCOMING_DAYS,
      preferredDateMaxDays: PREFERRED_DATE_MAX_DAYS,
      supportEmail: "support@example.com",
      requireVetVerification: true,
      autoApproveVerifiedSellers: false,
      maintenanceMode: false,
    },
  });

  // Demo only: the real flow saves through the backend, which validates and audits the change.
  const onSubmit = async (v: Values) => {
    record({ action: "Updated settings", target: `Fee ${v.platformFeePercent}%, upcoming window ${v.maxUpcomingDays} days`, area: "Settings" });
    setSaved(true);
  };

  return (
    <>
      <AdminPageHeader title="Settings" description="Platform rules that apply to every listing and order." />
      <DemoNotice>Demo console. Changes are recorded in the audit log for this session but are not applied to the marketplace.</DemoNotice>

      <form onSubmit={handleSubmit(onSubmit)} noValidate onChange={() => setSaved(false)} className="grid gap-6 xl:grid-cols-2">
        <Panel title="Fees & limits">
          <div className="space-y-4">
            <div>
              <label htmlFor="platformFeePercent" className="block text-sm font-medium text-slate-700 mb-1">Platform fee (% of each sale)</label>
              <input id="platformFeePercent" type="number" step="0.5" className={input} {...register("platformFeePercent", { valueAsNumber: true })} />
              {errors.platformFeePercent && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.platformFeePercent.message}</p>}
            </div>
            <div>
              <label htmlFor="maxUpcomingDays" className="block text-sm font-medium text-slate-700 mb-1">How far ahead sellers can advertise upcoming hatches and births (days)</label>
              <input id="maxUpcomingDays" type="number" className={input} {...register("maxUpcomingDays", { valueAsNumber: true })} />
              {errors.maxUpcomingDays && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.maxUpcomingDays.message}</p>}
            </div>
            <div>
              <label htmlFor="preferredDateMaxDays" className="block text-sm font-medium text-slate-700 mb-1">How far ahead buyers can choose a preferred date (days)</label>
              <input id="preferredDateMaxDays" type="number" className={input} {...register("preferredDateMaxDays", { valueAsNumber: true })} />
              {errors.preferredDateMaxDays && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.preferredDateMaxDays.message}</p>}
            </div>
            <div>
              <label htmlFor="supportEmail" className="block text-sm font-medium text-slate-700 mb-1">Support email</label>
              <input id="supportEmail" type="email" className={input} {...register("supportEmail")} />
              {errors.supportEmail && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.supportEmail.message}</p>}
            </div>
          </div>
        </Panel>

        <Panel title="Moderation rules">
          <div className="space-y-5">
            <Toggle id="requireVetVerification" label="Require verification for health records" description="Records show as verified only after an admin confirms them." {...register("requireVetVerification")} />
            <Toggle id="autoApproveVerifiedSellers" label="Auto-approve listings from verified sellers" description="Listings from verified sellers skip the review queue. Flagged listings are still reviewed." {...register("autoApproveVerifiedSellers")} />
            <Toggle id="maintenanceMode" label="Maintenance mode" description="Shows a maintenance page to buyers and sellers. Admins can still sign in." {...register("maintenanceMode")} />
          </div>
        </Panel>

        <div className="xl:col-span-2 flex flex-wrap items-center gap-4">
          <button type="submit" disabled={!isDirty} className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">Save settings</button>
          {saved && <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700"><Check className="w-4 h-4" aria-hidden /> Saved to the audit log (demo only, not applied)</p>}
        </div>
      </form>
    </>
  );
}
