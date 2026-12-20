import { PageHeader } from "@/components/dashboard/ui";
import { ErrorState } from "@/components/farm/StateViews";
import PayoutDetailsForm from "@/components/dashboard/PayoutDetailsForm";
import ProfileStatus from "@/components/dashboard/ProfileStatus";
import SettingsForm from "@/components/dashboard/SettingsForm";
import { PrivacyCard } from "@/components/dashboard/SettingsPanels";
import Tabs from "@/components/dashboard/Tabs";
import { profileCompletion } from "@/lib/profile";
import { getPayoutAccount } from "@/server/dal/payoutAccounts";
import { getProfile } from "@/server/dal/profile";
import { requireSession } from "@/server/session";

export const metadata = { title: "Settings | eFarm" };

export default async function VetSettingsPage() {
  const session = await requireSession("vet");
  const [profile, payoutAccount] = await Promise.all([getProfile(session), getPayoutAccount(session.userId)]);

  return (
    <>
      <PageHeader title="Settings" subtitle="Your details and where your visit fees are paid." />
      {profile ? (
        <Tabs
          label="Settings sections"
          before={<ProfileStatus profile={{ ...profile, seller: undefined }} completion={profileCompletion({ ...profile, seller: undefined }, 0)} />}
          tabs={[
            { id: "profile", label: "Profile", content: <SettingsForm profile={profile} /> },
            { id: "payouts", label: "Payout details", content: <PayoutDetailsForm account={payoutAccount} /> },
            { id: "privacy", label: "Privacy", content: <PrivacyCard /> },
          ]}
        />
      ) : (
        <ErrorState title="Your settings are unavailable" text="We could not load your account. Try again in a moment." />
      )}
    </>
  );
}
