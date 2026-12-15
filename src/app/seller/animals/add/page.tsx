import { PageHeader } from "@/components/dashboard/ui";
import RegisterAnimalForm from "@/components/registry/RegisterAnimalForm";
import { requireSession } from "@/server/session";

export const metadata = { title: "Register an animal | eFarm" };

export default async function SellerAddAnimalPage() {
  await requireSession("seller");
  return (
    <div className="space-y-6">
      <PageHeader title="Register an animal" subtitle="Add an animal you keep or want to sell. Choose whether to offer it for sale." />
      <RegisterAnimalForm canSell next="/seller/animals" />
    </div>
  );
}
