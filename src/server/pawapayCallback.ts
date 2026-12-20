import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { handlePawapayEvent } from "@/server/dal/payments";

type Kind = "deposit" | "payout" | "refund";

/**
 * PawaPay calls these addresses when a deposit, payout, refund or payment page (checkout) reaches its final status.
 * The body is never trusted: it only says which payment to look at, and the real status is read back from PawaPay.
 * So a forged or repeated call changes nothing. A failure answers 500, so PawaPay delivers it again.
 */
export const pawapayCallback = (kind: Kind, field: string) =>
  async function POST(request: NextRequest): Promise<NextResponse> {
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return new NextResponse(null, { status: 400 });
    }
    const id = typeof body[field] === "string" ? (body[field] as string) : undefined;
    // Only ids that look like what PawaPay sends are looked up.
    if (id && /^[A-Za-z0-9-]{8,64}$/.test(id)) {
      try {
        await handlePawapayEvent(kind, id);
      } catch {
        return new NextResponse(null, { status: 500 });
      }
    }
    return NextResponse.json({ ok: true });
  };
