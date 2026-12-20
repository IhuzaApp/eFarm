import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/server/mailer";
import { GOOGLE_COOKIE, googleAuthUrl, googleConfigured, pkceChallenge } from "@/server/google";

/** Step one: send the person to Google. A random state and a PKCE secret are kept in a short-lived cookie to check on the way back. */
export async function GET(request: NextRequest) {
  if (!googleConfigured()) return NextResponse.redirect(new URL("/login?error=google_off", appUrl()));

  const state = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const next = request.nextUrl.searchParams.get("next") ?? "";

  const response = NextResponse.redirect(googleAuthUrl(state, pkceChallenge(verifier)));
  response.cookies.set(GOOGLE_COOKIE, Buffer.from(JSON.stringify({ s: state, v: verifier, n: next.slice(0, 300) })).toString("base64url"), {
    httpOnly: true,
    secure: appUrl().startsWith("https://"),
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return response;
}
