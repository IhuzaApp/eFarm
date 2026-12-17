import CategoriesView from "@/components/admin/CategoriesView";
import { listCategoriesForAdmin } from "@/server/dal/adminData";
import { requireSession } from "@/server/session";

export const metadata = { title: "Categories | eFarm admin" };

export default async function AdminCategoriesPage() {
  const session = await requireSession("admin");
  return <CategoriesView categories={await listCategoriesForAdmin(session)} />;
}
