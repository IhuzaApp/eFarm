import "server-only";
import { LOCK_MINUTES, MAX_FAILED_LOGINS } from "@/server/dal/accounts";
import { asBackend } from "@/server/hasura";
import { verifyPassword } from "@/server/password";
import type { Session } from "@/server/session";

/**
 * Asks the signed-in person to prove it is them again before something that moves money. It checks the password of the
 * account that is signed in, never one sent along with a different identity. Wrong guesses count against the same limit as
 * signing in, so approving a payment cannot be used to guess a password: after five wrong tries the account is locked.
 */
export type ReauthResult = "ok" | "wrong" | "locked";

export const confirmPassword = async (session: Session, password: unknown): Promise<ReauthResult> => {
  if (typeof password !== "string" || password.length === 0 || password.length > 128) return "wrong";

  const data = await asBackend<{ users_by_pk: { password_hash: string | null; failed_logins: number; locked_until: string | null } | null }>(
    `query($id: uuid!) { users_by_pk(id: $id) { password_hash failed_logins locked_until } }`,
    { id: session.userId },
  );
  const user = data.users_by_pk;
  if (!user?.password_hash) return "wrong";
  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) return "locked";

  if (await verifyPassword(password, user.password_hash)) {
    if (user.failed_logins > 0) {
      await asBackend(`mutation($id: uuid!) { update_users_by_pk(pk_columns: { id: $id }, _set: { failed_logins: 0 }) { id } }`, { id: session.userId });
    }
    return "ok";
  }

  const bumped = await asBackend<{ update_users_by_pk: { failed_logins: number } }>(
    `mutation($id: uuid!) { update_users_by_pk(pk_columns: { id: $id }, _inc: { failed_logins: 1 }) { failed_logins } }`,
    { id: session.userId },
  );
  if (bumped.update_users_by_pk.failed_logins >= MAX_FAILED_LOGINS) {
    await asBackend(
      `mutation($id: uuid!, $until: timestamptz!) { update_users_by_pk(pk_columns: { id: $id }, _set: { failed_logins: 0, locked_until: $until }) { id } }`,
      { id: session.userId, until: new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() },
    );
    return "locked";
  }
  return "wrong";
};
