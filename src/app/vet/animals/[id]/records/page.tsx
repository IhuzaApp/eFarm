import VetAnimalSection from "@/components/registry/VetAnimalSection";

export default function VetAnimalRecordsPage({ params }: { params: Promise<{ id: string }> }) {
  return <VetAnimalSection params={params} section="records" />;
}
