import { notFound } from "next/navigation";
import PersonDetail from "@/components/admin/PersonDetail";
import { getAdminPerson } from "@/server/dal/adminData";
import { listPersonFiles } from "@/server/dal/media";
import { requireSession } from "@/server/session";

export default async function AdminPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession("admin");
  const person = await getAdminPerson(session, { sellerId: id });
  if (!person) notFound();
  const files = await listPersonFiles(session, person.id, person.seller?.id);
  return <PersonDetail person={person} files={files} view="seller" back={{ href: "/admin/sellers", label: "Sellers" }} selfId={session.userId} />;
}