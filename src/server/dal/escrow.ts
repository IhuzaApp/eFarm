import "server-only";
import { codeMatches, decryptCode } from "@/server/crypto";
import { MAX_CODE_ATTEMPTS, formatCode, normalizeCode } from "@/lib/escrow";
import { HasuraError, asBackend } from "@/server/hasura";
import { refundForTarget } from "@/server/dal/payments";
import { getSettings } from "@/server/dal/settings";
import { notifyEarning } from "@/server/notify";
import { canBuy, type Session } from "@/server/session";
import type { CodeResult } from "@/types/orders";

/**
 * Everything that moves held money. Each function first checks who is asking and that they own the order,
 * then calls a database function that does the whole change in one transaction.
 */

interface EscrowSecret {
  id: string;
  order_id: string;
  status: string;
  failed_attempts: number;
  code_hash: string;
  code_ciphertext: string | null;
}

const isNotHeld = (error: unknown): boolean => error instanceof HasuraError && /escrow_not_held|escrow_not_found/.test(error.message);

/** The escrow row for an order, only if the order matches the scope. Reads the secret columns. */
const findEscrow = async (orderNumber: string, scope: Record<string, unknown>): Promise<EscrowSecret | undefined> => {
  const data = await asBackend<{ escrow_payments: EscrowSecret[] }>(
    `query($where: escrow_payments_bool_exp!) { escrow_payments(where: $where, limit: 1) { id order_id status failed_attempts code_hash code_ciphertext } }`,
    { where: { order: { order_number: { _eq: orderNumber }, ...scope } } },
  );
  return data.escrow_payments[0];
};

const release = async (orderId: string, by: "buyer_code" | "admin", actor: string | null) => {
  const result = await asBackend(
    `mutation($order: uuid!, $by: String!, $actor: uuid, $fee: numeric!) {
       release_escrow(args: { p_order_id: $order, p_released_by: $by, p_actor: $actor, p_fee_rate: $fee }) { id status }
     }`,
    { order: orderId, by, actor, fee: (await getSettings()).sellerFeePct / 100 },
  );
  notifyEarning({ orderId });
  return result;
};

/** The seller enters the code the buyer gave them. A correct code releases the payment to the seller's wallet. */
export const submitConfirmationCode = async (session: Session, orderNumber: string, rawCode: string): Promise<CodeResult> => {
  if (session.role !== "seller") return { status: "unavailable" };

  const code = normalizeCode(rawCode);
  if (!/^\d{6}$/.test(code)) return { status: "invalid" };

  const escrow = await findEscrow(orderNumber, { seller: { user_id: { _eq: session.userId } } });
  if (!escrow || escrow.status !== "held") return { status: "unavailable" };
  if (escrow.failed_attempts >= MAX_CODE_ATTEMPTS) return { status: "locked" };

  if (codeMatches(escrow.order_id, code, escrow.code_hash)) {
    try {
      await release(escrow.order_id, "buyer_code", null);
      return { status: "released" };
    } catch (error) {
      if (isNotHeld(error)) return { status: "unavailable" };
      throw error;
    }
  }

  try {
    const result = await asBackend<{ record_failed_code_attempt: { failed_attempts: number }[] }>(
      `mutation($order: uuid!, $max: Int!) { record_failed_code_attempt(args: { p_order_id: $order, p_max_attempts: $max }) { failed_attempts } }`,
      { order: escrow.order_id, max: MAX_CODE_ATTEMPTS },
    );
    const used = result.record_failed_code_attempt[0]?.failed_attempts ?? MAX_CODE_ATTEMPTS;
    return used >= MAX_CODE_ATTEMPTS ? { status: "locked" } : { status: "wrong", remaining: MAX_CODE_ATTEMPTS - used };
  } catch (error) {
    if (isNotHeld(error)) return { status: "unavailable" };
    throw error;
  }
};

/** An admin releases a held payment by hand, or returns it to the buyer. */
export const resolveEscrowAsAdmin = async (session: Session, orderNumber: string, decision: "release" | "refund"): Promise<boolean> => {
  if (session.role !== "admin") return false;
  const escrow = await findEscrow(orderNumber, {});
  if (!escrow || escrow.status !== "held") return false;

  try {
    if (decision === "release") {
      await release(escrow.order_id, "admin", session.userId);
    } else {
      await asBackend(
        `mutation($order: uuid!, $actor: uuid!) { refund_escrow(args: { p_order_id: $order, p_actor: $actor }) { id } }`,
        { order: escrow.order_id, actor: session.userId },
      );
      // The buyer's money goes back through the gateway too.
      await refundForTarget({ orderId: escrow.order_id });
    }
    return true;
  } catch (error) {
    if (isNotHeld(error)) return false;
    throw error;
  }
};

export type RevealResult = { ok: true; code: string } | { ok: false };

/** The buyer looks up their own code. It is only ever handed out while the payment is still held. */
export const revealCodeToBuyer = async (session: Session, orderNumber: string): Promise<RevealResult> => {
  if (!canBuy(session)) return { ok: false };
  const escrow = await findEscrow(orderNumber, { buyer_id: { _eq: session.userId } });
  if (!escrow || escrow.status !== "held" || !escrow.code_ciphertext) return { ok: false };
  return { ok: true, code: formatCode(decryptCode(escrow.code_ciphertext)) };
};

/** An admin looks at a code. Every look is written to the audit log. */
export const revealCodeToAdmin = async (session: Session, orderNumber: string): Promise<RevealResult> => {
  if (session.role !== "admin") return { ok: false };
  const escrow = await findEscrow(orderNumber, {});
  if (!escrow || escrow.status !== "held" || !escrow.code_ciphertext) return { ok: false };

  await asBackend(
    `mutation($o: audit_log_insert_input!) { insert_audit_log_one(object: $o) { id } }`,
    { o: { actor_user_id: session.userId, actor_name: session.name, action: "Viewed confirmation code", target: orderNumber, area: "Finance" } },
  );
  return { ok: true, code: formatCode(decryptCode(escrow.code_ciphertext)) };
};
