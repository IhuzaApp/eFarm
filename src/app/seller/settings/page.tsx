import { PageHeader } from "@/components/dashboard/ui";
import SettingsForm from "@/components/dashboard/SettingsForm";

export default function SellerSettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Set up your seller profile, notifications and payouts." />
      <SettingsForm
        role="seller"
        defaults={{
          name: "Happy Paws",
          email: "hello@happypaws.example",
          phone: "",
          city: "Kigali, Rwanda",
          businessName: "Happy Paws Breeder",
          bio: "Family-run Golden Retriever breeder focused on health-tested, well-socialised puppies.",
        }}
      />
    </>
  );
}
