import "server-only";
import { createHash } from "node:crypto";
import { appUrl } from "@/server/mailer";

/** Sign in with Google (OAuth 2.0 authorization code flow with PKCE). Needs GOOGLE_ID and GOOGLE_SECRET. */
export const googleConfigured = (): boolean => !!process.env.GOOGLE_ID && !!process.env.GOOGLE_SECRET;

/** Add this exact address to "Authorised redirect URIs" on the OAuth client in Google Cloud. */
export const googleRedirectUri = (): string => `${appUrl()}/api/auth/google/callback`;

/** The short-lived cookie that holds the state and PKCE secret between leaving for Google and coming back. */
export const GOOGLE_COOKIE = "pc_google_oauth";

export const pkceChallenge = (verifier: string): string => createHash("sha256").update(verifier).digest("base64url");

export const googleAuthUrl = (state: string, challenge: string): string => {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_ID!,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
};

/** Trades the code for the person's Google email. Returns undefined unless Google says the email is confirmed. */
export const googleEmailFromCode = async (code: string, verifier: string): Promise<string | undefined> => {
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_ID!,
      client_secret: process.env.GOOGLE_SECRET!,
      redirect_uri: googleRedirectUri(),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!token.ok) return undefined;
  const { access_token } = (await token.json()) as { access_token?: string };
  if (!access_token) return undefined;

  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10_000) });
  if (!info.ok) return undefined;
  const user = (await info.json()) as { email?: string; email_verified?: boolean };
  return user.email && user.email_verified === true ? user.email.toLowerCase() : undefined;
};
