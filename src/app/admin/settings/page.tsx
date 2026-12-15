import DemoSettings from "@/components/admin/DemoSettings";
import PlatformSettingsForm from "@/components/admin/PlatformSettingsForm";
import { AdminPageHeader } from "@/components/admin/ui";
import { getSettings } from "@/server/dal/settings";
import { requireSession } from "@/server/session";

export const metadata = { title: "Settings | eFarm admin" };

export default async function AdminSettingsPage() {
  await requireSession("admin");
  const settings = await getSettings();

  return (
    <>
      <AdminPageHeader title="Settings" description="Fees, percentages, fines and time limits. Saved changes apply to every new payment, booking, order and payout straight away." />
      <PlatformSettingsForm initial={settings} />
      <div className="mt-10">
        <DemoSettings />
      </div>
    </>
  );
}
