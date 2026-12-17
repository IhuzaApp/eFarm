import Link from "next/link";
import { PageHeader } from "@/components/dashboard/ui";
import MyRecordsView from "@/components/dashboard/MyRecordsView";
import { EmptyState } from "@/components/farm/StateViews";
import { listMyRecords } from "@/server/dal/myRecords";
import { requireSession } from "@/server/session";

export const metadata = { title: "Medical records | eFarm" };

export default async function MedicalRecordsPage() {
  const session = await requireSession("buyer", "seller");
  const { animals, records } = await listMyRecords(session);

  return (
    <>
      <PageHeader
        title="Medical records"
        subtitle="Vaccinations, treatments and vet visits across all your animals. To add a record or a document, open the animal."
        action={<Link href="/dashboard/my-animals" className="inline-flex items-center gap-2 rounded-full bg-primary-600 text-white px-5 py-2.5 text-sm font-semibold hover:bg-primary-700 transition-colors">Open my animals</Link>}
      />
      {animals.length === 0 ? (
        <EmptyState emoji="🩺" title="No animals yet" text="Register or buy an animal and its health records will show here." action={{ href: "/dashboard/add-animal", label: "Register an animal" }} />
      ) : (
        <MyRecordsView animals={animals} records={records} />
      )}
    </>
  );
}
