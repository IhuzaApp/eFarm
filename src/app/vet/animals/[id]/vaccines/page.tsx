import VetAnimalSection from "@/components/registry/VetAnimalSection";

export default function VetAnimalVaccinesPage({ params }: { params: Promise<{ id: string }> }) {
  return <VetAnimalSection params={params} section="vaccines" />;
}
