"use server";

import { decidePayoutRequest, type PayoutDecision, payOutWallet, releaseOrRefundOrder, resolveVetBookingPayment, checkPayoutStatus, retryGatewayRefund } from "@/server/dal/finance";
import { getSession } from "@/server/session";
import type { MoneyResult } from "@/lib/finance";

/**
 * Every action here moves money, so each one takes the admin's password and checks it on the server before anything
 * changes. The password is only used for that check and is never stored or logged.
 */

/** Releases a held order payment to the seller, or refunds it to the buyer. */
export async function resolveOrderPaymentAction(order: string, decision: "release" | "refund", password: string): Promise<MoneyResult> {
  return releaseOrRefundOrder(await getSession(), order, decision, password);
}

/** Releases or refunds a held vet booking payment, for example one locked after wrong codes. */
export async function resolveVetPaymentAction(number: string, decision: "release" | "refund", password: string): Promise<MoneyResult> {
  return resolveVetBookingPayment(await getSession(), number, decision, password);
}

/** Approves or rejects a payout request, sends it through a gateway, or marks it as paid by hand. */
export async function decidePayoutAction(payoutId: string, decision: PayoutDecision, password: string): Promise<MoneyResult> {
  return decidePayoutRequest(await getSession(), payoutId, decision, password);
}

/** Pays a seller's or vet's wallet out to their MTN number. */
export async function payOutWalletAction(kind: "seller" | "vet", ownerId: string, amount: number, password: string): Promise<MoneyResult> {
  return payOutWallet(await getSession(), kind, ownerId, amount, password);
}

/** Checks with the gateway how a payout that is being sent has ended. */
export async function checkPayoutAction(payoutId: string): Promise<MoneyResult> {
  return checkPayoutStatus(await getSession(), payoutId);
}

/** Tries again to return a payment to the person who paid. */
export async function retryRefundAction(attemptId: string, password: string): Promise<MoneyResult> {
  return retryGatewayRefund(await getSession(), attemptId, password);
}
