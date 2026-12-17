import "server-only";
import { asRole } from "@/server/hasura";
import { actorOf, type Session } from "@/server/session";
import type { AuditEntry } from "@/types/adminData";

/** The audit log kept by the database, newest first. Admins only. */
export const listAuditEntries = async (session: Session): Promise<AuditEntry[]> => {
  if (session.role !== "admin") return [];
  const data = await asRole<{ audit_log: { id: string; actor_name: string; action: string; target: string; area: string; created_at: string }[] }>(
    actorOf(session),
    `{ audit_log(order_by: { created_at: desc }, limit: 300) { id actor_name action target area created_at } }`,
  );
  return data.audit_log.map((e) => ({ id: e.id, at: e.created_at, actor: e.actor_name, action: e.action, target: e.target, area: e.area }));
};
