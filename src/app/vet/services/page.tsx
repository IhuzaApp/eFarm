import { PageHeader } from "@/components/dashboard/ui";
import ServicesEditor from "@/components/vets/ServicesEditor";
import { getOwnVetProfile } from "@/server/dal/vets";
import { requireSession } from "@/server/session";

export const metadata = { title: "Services | eFarm" };

export default async function VetServicesPage() {
  const session = await requireSession("vet");
  const profile = await getOwnVetProfile(session);
  if (!profile) return <p className="rounded-3xl bg-white p-10 text-center text-sm text-neutral-500 shadow-soft">Your vet profile could not be found.</p>;

  return (
    <>
      <PageHeader title="Services and speciality" subtitle="What you treat and what you charge. This is what customers see in the vet directory." />
      <ServicesEditor profile={profile} />
    </>
  );
}
