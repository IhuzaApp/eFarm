import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { sign, verifySignature } from "@/server/crypto";
import { asBackend, type Actor, type HasuraRole } from "@/server/hasura";

/**
 * Who is signed in. The session is a signed, HttpOnly cookie, and every request re-checks the user in the
 * database, so a suspended account stops working immediately.
 *
 * Sign-in checks the email and password against the database (see app/actions/auth.ts). If Auth.js or an SSO
 * provider is added later, only `createSession` has to change: everything else reads the session through `getSession`.
 */
export type AppRole = "buyer" | "seller" | "vet" | "admin";

export const SESSION_COOKIE = "pc_session";
const TTL_SECONDS = 8 * 60 * 60;

export interface Session {
  userId: string;
  role: AppRole;
  name: string;
  email: string;
  initials: string;
  /** Set for sellers: the seller profile this account runs. */
  sellerId?: string;
}

const dbRole: Record<string, AppRole> = { buyer: "buyer", seller: "seller", veterinarian: "vet", admin: "admin" };
const hasuraRole: Record<AppRole, HasuraRole> = { buyer: "buyer", seller: "seller", vet: "vet", admin: "platform_admin" };

export const actorOf = (session: Session): Actor => ({ role: hasuraRole[session.role], userId: session.userId });

/**
 * The database role for a person's own things: their animals, orders and bookings as a buyer.
 * A seller is also a buyer, so a seller's own pets and purchases are read with the buyer's rules.
 */
export const personalActorOf = (session: Session): Actor =>
  session.role === "seller" ? { role: "buyer", userId: session.userId } : actorOf(session);

/** Buyers and sellers can both buy, keep their own animals and book vets. Vets and admins cannot. */
export const canBuy = (session: Session): boolean => session.role === "buyer" || session.role === "seller";

const initialsOf = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");

export const createSession = async (userId: string, role: AppRole): Promise<void> => {
  const payload = Buffer.from(JSON.stringify({ u: userId, r: role, e: Math.floor(Date.now() / 1000) + TTL_SECONDS })).toString("base64url");
  (await cookies()).set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
  });
};

export const destroySession = async (): Promise<void> => {
  (await cookies()).delete(SESSION_COOKIE);
};

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  sellers: { id: string }[];
}

/** The signed-in user, or null. Cached for the length of one request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const [payload, signature] = raw.split(".");
  if (!payload || !signature || !verifySignature(payload, signature)) return null;

  let claims: { u?: string; r?: string; e?: number };
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!claims.u || !claims.r || !claims.e) return null;
  // Expiry is checked against the current time, so this must run when a request arrives, never at build time.
  await connection();
  if (claims.e < Date.now() / 1000) return null;

  const data = await asBackend<{ users_by_pk: UserRow | null }>(
    `query($id: uuid!) { users_by_pk(id: $id) { id email full_name role status sellers(limit: 1) { id } } }`,
    { id: claims.u },
  );
  const user = data.users_by_pk;
  if (!user || user.status !== "active" || dbRole[user.role] !== claims.r) return null;

  return {
    userId: user.id,
    role: dbRole[user.role],
    name: user.full_name,
    email: user.email,
    initials: initialsOf(user.full_name),
    sellerId: user.sellers[0]?.id,
  };
});

/** For pages and actions that need a signed-in user of one of the given roles. */
export const requireSession = async (...roles: AppRole[]): Promise<Session> => {
  const session = await getSession();
  if (!session) redirect("/login");
  // A buyer who opens a seller page is sent to the page where they can become a seller.
  if (roles.length > 0 && !roles.includes(session.role)) redirect(session.role === "buyer" && roles.includes("seller") ? "/sell" : "/login?reason=role");
  return session;
};
