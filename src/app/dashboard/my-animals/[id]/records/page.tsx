import OwnerAnimalSection from "@/components/registry/OwnerAnimalSection";

export default function MyAnimalRecordsPage({ params }: { params: Promise<{ id: string }> }) {
  return <OwnerAnimalSection params={params} section="records" />;
}
