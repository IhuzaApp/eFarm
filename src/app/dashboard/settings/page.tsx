import { PageHeader } from "@/components/dashboard/ui";
import { ErrorState } from "@/components/farm/StateViews";
import ProfileStatus from "@/components/dashboard/ProfileStatus";
import SettingsForm from "@/components/dashboard/SettingsForm";
import { PrivacyCard } from "@/components/dashboard/SettingsPanels";
import Tabs from "@/components/dashboard/Tabs";
import { profileCompletion } from "@/lib/profile";
import { getProfile } from "@/server/dal/profile";
import { requireSession } from "@/server/session";

export default async function DashboardSettingsPage() {
  const session = await requireSession("buyer", "seller");
  const profile = await getProfile(session);

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account details and privacy." />
      {profile ? (
        <Tabs
          label="Settings sections"
          before={<ProfileStatus profile={{ ...profile, seller: undefined }} completion={profileCompletion({ ...profile, seller: undefined }, 0)} />}
          tabs={[
            { id: "profile", label: "Profile", content: <SettingsForm profile={profile} /> },
            { id: "privacy", label: "Privacy", content: <PrivacyCard /> },
          ]}
        />
      ) : (
        <ErrorState title="Your settings are unavailable" text="We could not load your account. Try again in a moment." />
      )}
    </>
  );
}
