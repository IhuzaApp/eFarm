import { PageHeader } from "@/components/dashboard/ui";
import SettingsForm from "@/components/dashboard/SettingsForm";

export default function DashboardSettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Set up your profile, privacy and notifications." />
      <SettingsForm role="owner" defaults={{ name: "John Smith", email: "john.smith@example.com", phone: "", city: "Kigali, Rwanda" }} />
    </>
  );
}
