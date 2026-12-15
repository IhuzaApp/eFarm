import { NextResponse, type NextRequest } from "next/server";
import { handlePawapayEvent } from "@/server/dal/payments";

/**
 * PawaPay calls this when a deposit, payout or refund reaches its final status. The body is never trusted: it is only used to
 * learn which payment to look at, and the real status is read back from PawaPay. So a forged or repeated call changes nothing.
 * (Set this address as the callback URL for deposits, payouts and refunds in the PawaPay Dashboard.)
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const pick = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : undefined);
  const depositId = pick("depositId");
  const payoutId = pick("payoutId");
  const refundId = pick("refundId");

  try {
    if (depositId) await handlePawapayEvent("deposit", depositId);
    else if (payoutId) await handlePawapayEvent("payout", payoutId);
    else if (refundId) await handlePawapayEvent("refund", refundId);
  } catch {
    // A failure answers 500, so PawaPay delivers it again.
    return new NextResponse(null, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
