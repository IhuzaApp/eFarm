import "server-only";
import { asBackend } from "@/server/hasura";
import { getSettings } from "@/server/dal/settings";
import { notifyOrdersExpired } from "@/server/notify";

/**
 * Releases reservations that were not paid in time: the stock goes back, the order is marked expired and the audit log says so.
 * It runs whenever orders are read or a payment starts, so nothing has to be scheduled. Never throws: a failure here must not stop a page.
 */
export const expireUnpaidOrders = async (): Promise<number> => {
  try {
    const { reservationPayHours } = await getSettings();
    if (!(reservationPayHours > 0)) return 0;
    const result = await asBackend<{ expire_unpaid_orders: { id: string }[] }>(
      `mutation($h: Int!) { expire_unpaid_orders(args: { p_hours: $h }) { id } }`,
      { h: reservationPayHours },
    );
    if (result.expire_unpaid_orders.length > 0) notifyOrdersExpired(result.expire_unpaid_orders.map((o) => o.id));
    return result.expire_unpaid_orders.length;
  } catch {
    return 0;
  }
};
