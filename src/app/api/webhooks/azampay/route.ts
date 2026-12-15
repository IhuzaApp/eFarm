import { NextResponse, type NextRequest } from "next/server";
import { verifyWebhook } from "@/server/azampay";
import { handleGatewayEvent } from "@/server/dal/payments";

/**
 * AzamPay sends every final result here. The signature is checked over the raw body first, and the message is then only
 * used to know which payment to look at: the real status is read back from the gateway. A repeated delivery changes nothing.
 */
export async function POST(request: NextRequest) {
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
      // A failure answers 500, so the gateway delivers it again.
      return new NextResponse(null, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
