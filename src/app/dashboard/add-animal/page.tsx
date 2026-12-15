import { PageHeader } from "@/components/dashboard/ui";
import RegisterAnimalForm from "@/components/registry/RegisterAnimalForm";
import { requireSession } from "@/server/session";

export const metadata = { title: "Register an animal | eFarm" };

export default async function AddAnimalPage() {
  const session = await requireSession("buyer", "seller");
  return (
    <div className="space-y-6">
      <PageHeader title="Register an animal" subtitle="Add a pet or farm animal you own, with photos. It gets a permanent ID and its own health record." />
      <RegisterAnimalForm canSell={false} isSeller={session.role === "seller"} next="/dashboard/my-animals/{id}" />
    </div>
  );
}
