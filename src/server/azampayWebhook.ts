import { NextResponse, type NextRequest } from "next/server";
import { verifyWebhook } from "@/server/azampay";
import { handleGatewayEvent } from "@/server/dal/payments";

/**
 * AzamPay calls this when a payment, payout or refund changes (Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature).
 * The signature is checked over the raw body first, so a forged or replayed call is refused with 401. Even a real call is only used to
 * learn which payment to look at: the status itself is read back from AzamPay, so nothing in the message can move money by itself.
 * A failure answers 500, so AzamPay delivers the message again.
 */
export async function azampayWebhook(request: NextRequest): Promise<NextResponse> {
  const raw = await request.text();
  if (!verifyWebhook(request.headers, raw)) return new NextResponse(null, { status: 401 });

  let body: { type?: string; data?: Record<string, unknown> };
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const eventId = request.headers.get("webhook-id") ?? "";
  const type = body.type ?? request.headers.get("x-azampay-event-type") ?? "";

  // A test event from the dashboard has nothing to apply.
  if (type !== "webhook.test") {
    try {
      await handleGatewayEvent(eventId, type, body.data ?? {});
    } catch {
      return new NextResponse(null, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
