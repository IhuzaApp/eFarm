import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * A first, cheap gate: anyone without a session cookie is sent to sign in before the signed-in areas load.
 * It does not decide who may see what. Every page and server action checks the session and role again.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has("pc_session")) return NextResponse.next();

  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/dashboard/:path*", "/seller/:path*", "/vet/:path*", "/admin/:path*"],
};
