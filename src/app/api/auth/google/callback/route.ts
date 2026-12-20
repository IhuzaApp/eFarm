import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { landingFor } from "@/lib/accounts";
import { authenticateGoogleEmail } from "@/server/dal/accounts";
import { GOOGLE_COOKIE, googleConfigured, googleEmailFromCode } from "@/server/google";
import { appUrl } from "@/server/mailer";
import { createSession } from "@/server/session";

const back = (error: string) => {
  const response = NextResponse.redirect(new URL(`/login?error=${error}`, appUrl()));
  response.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/auth/google" });
  return response;
};

/** Step two: Google sends the person back here with a code. Only an existing, usable account is signed in. */
export async function GET(request: NextRequest) {
  if (!googleConfigured()) return back("google_off");
  const params = request.nextUrl.searchParams;
  if (params.get("error")) return back("google_cancelled");

  const code = params.get("code");
  const state = params.get("state");
  let saved: { s?: string; v?: string; n?: string } = {};
  try {
    saved = JSON.parse(Buffer.from(request.cookies.get(GOOGLE_COOKIE)?.value ?? "", "base64url").toString());
  } catch {
    return back("google_failed");
  }
  if (!code || !state || !saved.s || !saved.v) return back("google_failed");
  const a = Buffer.from(state);
  const b = Buffer.from(saved.s);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return back("google_failed");

  let email: string | undefined;
  try {
    email = await googleEmailFromCode(code, saved.v);
  } catch {
    return back("google_failed");
  }
  if (!email) return back("google_failed");

  const result = await authenticateGoogleEmail(email);
  if (!result.ok) return back(result.reason === "no-account" ? "google_no_account" : result.reason === "pending" ? "google_pending" : "google_blocked");

  await createSession(result.userId, result.role);
  const response = NextResponse.redirect(new URL(landingFor(result.role, saved.n), appUrl()));
  response.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/auth/google" });
  return response;
}
