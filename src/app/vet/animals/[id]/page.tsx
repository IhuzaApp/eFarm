import VetAnimalSection from "@/components/registry/VetAnimalSection";

export default function VetAnimalOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  return <VetAnimalSection params={params} section="overview" />;
}
