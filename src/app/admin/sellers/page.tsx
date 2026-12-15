import { Suspense } from "react";
import SellerDocumentsReview from "@/components/admin/SellerDocumentsReview";
import SellersView from "@/components/admin/SellersView";

export default function AdminSellersPage() {
  return (
    <>
      <SellersView />
      <Suspense fallback={null}>
        <SellerDocumentsReview />
      </Suspense>
    </>
  );
}
