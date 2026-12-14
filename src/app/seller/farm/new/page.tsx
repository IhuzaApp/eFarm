import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/dashboard/ui";
import ListingForm from "@/components/farm/seller/ListingForm";

export default function NewFarmListingPage() {
  return (
    <>
      <Link href="/seller/listings" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-primary-600 mb-4">
        <ArrowLeft className="w-4 h-4" /> All listings
      </Link>
      <PageHeader title="New listing" subtitle="Sell an individual animal, a batch, or advertise an upcoming hatch or birth." />
      <ListingForm />
    </>
  );
}
