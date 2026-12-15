import OwnerAnimalSection from "@/components/registry/OwnerAnimalSection";

export default function MyAnimalVaccinesPage({ params }: { params: Promise<{ id: string }> }) {
  return <OwnerAnimalSection params={params} section="vaccines" />;
}
