import { PageHeader } from "@/components/dashboard/ui";
import { ErrorState } from "@/components/farm/StateViews";
import ProfileStatus from "@/components/dashboard/ProfileStatus";
import SellerMedia from "@/components/dashboard/SellerMedia";
import SettingsForm from "@/components/dashboard/SettingsForm";
import PayoutDetailsForm from "@/components/dashboard/PayoutDetailsForm";
import { PrivacyCard } from "@/components/dashboard/SettingsPanels";
import Tabs from "@/components/dashboard/Tabs";
import { profileCompletion } from "@/lib/profile";
import { listMySellerDocuments } from "@/server/dal/media";
import { getPayoutAccount } from "@/server/dal/payoutAccounts";
import { getProfile } from "@/server/dal/profile";
import { requireSession } from "@/server/session";

export default async function SellerSettingsPage() {
  const session = await requireSession("seller");
  const [profile, documents, payoutAccount] = await Promise.all([getProfile(session), listMySellerDocuments(session), getPayoutAccount(session.userId)]);

  return (
    <>
      <PageHeader title="Settings" subtitle="Your seller profile, verification documents and payouts." />
      {profile ? (
        <Tabs
          label="Settings sections"
          before={<ProfileStatus profile={profile} completion={profileCompletion(profile, documents.length)} />}
          tabs={[
            { id: "profile", label: "Profile", content: <SettingsForm profile={profile} /> },
            { id: "documents", label: "Verification documents", content: <SellerMedia sellerId={session.sellerId} documents={documents} /> },
            { id: "payouts", label: "Payouts", content: <PayoutDetailsForm account={payoutAccount} /> },
            { id: "privacy", label: "Privacy", content: <PrivacyCard /> },
          ]}
        />
      ) : (
        <ErrorState title="Your settings are unavailable" text="We could not load your account. Try again in a moment." />
      )}
    </>
  );
}
