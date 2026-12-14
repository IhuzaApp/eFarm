import VetLookup from "@/components/registry/VetLookup";

export const metadata = { title: "Veterinarian portal | PetConnect" };

export default function VetHomePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Find an animal</h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">
          Every animal and group on PetConnect has a permanent ID. Enter it to see the full history, then add the treatment, vaccination or check-up from your visit.
          Records you enter are marked as entered by a licensed vet, and each lookup is recorded for the owner.
        </p>
      </div>
      <VetLookup />
    </div>
  );
}
