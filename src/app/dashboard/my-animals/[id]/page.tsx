import OwnerAnimalSection from "@/components/registry/OwnerAnimalSection";

export default function MyAnimalOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  return <OwnerAnimalSection params={params} section="overview" />;
}
