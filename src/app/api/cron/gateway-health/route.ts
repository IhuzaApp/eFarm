import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { probeGateway } from "@/server/dal/gateways";

/**
 * Lets a scheduler (Azure, a cron service) check both payment gateways every few minutes, so an outage is noticed even when
 * nobody is paying. Send `Authorization: Bearer <CRON_SECRET>`. Without CRON_SECRET in the environment this does not exist.
 */
const handle = async (request: NextRequest) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new NextResponse(null, { status: 404 });

  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new NextResponse(null, { status: 401 });

  await Promise.all([probeGateway("azampay"), probeGateway("pawapay")]);
  return NextResponse.json({ ok: true });
};

export { handle as GET, handle as POST };
