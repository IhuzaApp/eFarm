import "server-only";
import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import type { RegisterValues } from "@/lib/accounts";
import { SELLER_TERMS_VERSION } from "@/lib/seller-terms";
import { generateCode, generateResetToken, hashResetToken } from "@/server/crypto";
import { HasuraError, asBackend } from "@/server/hasura";
import { appUrl } from "@/server/mailer";
import { sendPasswordResetEmail, sendVerificationCode } from "@/server/notify";
import { hashPassword, spendTimeLikeAPasswordCheck, verifyPassword } from "@/server/password";
import type { AppRole } from "@/server/session";

const dbRole = { buyer: "buyer", seller: "seller", vet: "veterinarian" } as const;
const appRole: Record<string, AppRole> = { buyer: "buyer", seller: "seller", veterinarian: "vet", admin: "admin" };

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export type RegisterResult =
  | { ok: true; userId: string; role: "buyer" | "seller" | "vet"; approvalNeeded: boolean }
  | { ok: false; field?: "email" | "licence"; message: string };

const blank = (value: string | undefined): string | null => (value && value.trim() ? value.trim() : null);

/**
 * Creates the account, and its seller or vet profile, in one request. Buyers and sellers can sign in straight away.
 * A veterinarian stays pending until an admin has checked the licence, and a seller's profile stays pending
 * until an admin verifies it.
 */
export const registerAccount = async (v: RegisterValues): Promise<RegisterResult> => {
  const passwordHash = await hashPassword(v.password);
  const approvalNeeded = v.role === "vet";

  const user: Record<string, unknown> = {
    email: v.email,
    full_name: v.fullName,
    phone: v.phone,
    country: v.country,
    city: v.city,
    district: blank(v.district),
    role: dbRole[v.role],
    status: approvalNeeded ? "pending" : "active",
    password_hash: passwordHash,
  };
  if (v.role === "seller") {
    user.sellers = { data: [{ name: v.businessName, kind: v.sellerKind, city: v.city, district: blank(v.district), verification_status: "pending", terms_version: SELLER_TERMS_VERSION, terms_accepted_at: new Date().toISOString() }] };
  }
  if (v.role === "vet") {
    user.vet_profile = { data: { clinic: v.clinic, licence_number: v.licence, district: blank(v.district) ?? v.city } };
  }

  try {
    const data = await asBackend<{ insert_users_one: { id: string } }>(
      `mutation($u: users_insert_input!) { insert_users_one(object: $u) { id } }`,
      { u: user },
    );
    return { ok: true, userId: data.insert_users_one.id, role: v.role, approvalNeeded };
  } catch (error) {
    if (error instanceof HasuraError && /users_email_lower_key/.test(error.message)) {
      return { ok: false, field: "email", message: "An account with this email already exists. Sign in instead." };
    }
    if (error instanceof HasuraError && /licence_number/.test(error.message)) {
      return { ok: false, field: "licence", message: "That licence number is already registered." };
    }
    throw error;
  }
};

/** Removes an account that was just created, when something that had to go with it failed. */
export const discardNewAccount = async (userId: string): Promise<void> => {
  await asBackend(`mutation($id: uuid!) { delete_users_by_pk(id: $id) { id } }`, { id: userId }).catch(() => undefined);
};

/** The ID type and number given at sign-up. Only admins read it, through the server. */
export const saveIdentityCheck = async (userId: string, idType: "national_id" | "passport", idNumber: string): Promise<void> => {
  await asBackend(
    `mutation($o: identity_checks_insert_input!) { insert_identity_checks_one(object: $o) { user_id } }`,
    { o: { user_id: userId, id_type: idType, id_number: idNumber } },
  );
};

/* ---------- Email confirmation ---------- */

const CODE_TTL_MINUTES = 15;
const CODE_LIMIT_PER_HOUR = 5;
const MAX_CODE_ATTEMPTS = 5;

const codeHash = (userId: string, code: string): string => hashResetToken(`email-code:${userId}:${code}`);

/**
 * Emails a new 6-digit confirmation code. Only the newest code works. Does nothing for an unknown or already confirmed email,
 * and for one that asked too often, and the caller cannot tell which.
 */
export const sendEmailCode = async (email: string): Promise<void> => {
  const found = await asBackend<{ users: { id: string; full_name: string | null; email_verified_at: string | null; recent: { aggregate: { count: number } } }[] }>(
    `query($email: String!, $since: timestamptz!) {
      users(where: { email: { _eq: $email } }, limit: 1) {
        id full_name email_verified_at
        recent: email_verifications_aggregate(where: { created_at: { _gte: $since } }) { aggregate { count } }
      }
    }`,
    { email, since: new Date(Date.now() - 60 * 60_000).toISOString() },
  );
  const user = found.users[0];
  if (!user || user.email_verified_at || user.recent.aggregate.count >= CODE_LIMIT_PER_HOUR) return;

  const code = generateCode();
  await asBackend(
    `mutation($id: uuid!, $hash: String!, $expires: timestamptz!, $now: timestamptz!) {
      update_email_verifications(where: { user_id: { _eq: $id }, used_at: { _is_null: true } }, _set: { used_at: $now }) { affected_rows }
      insert_email_verifications_one(object: { user_id: $id, code_hash: $hash, expires_at: $expires }) { id }
    }`,
    { id: user.id, hash: codeHash(user.id, code), expires: new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString(), now: new Date().toISOString() },
  );
  await sendVerificationCode(email, user.full_name ?? "", code);
};

export type ConfirmResult =
  | { ok: true; userId: string; role: "buyer" | "seller" | "vet" | "admin"; status: string }
  | { ok: false; reason: "wrong" | "expired" };

/** Checks the code the person typed. A code is closed after 5 wrong tries, so it cannot be guessed. */
export const confirmEmailCode = async (email: string, code: string): Promise<ConfirmResult> => {
  const found = await asBackend<{ users: { id: string; role: string; status: string; email_verified_at: string | null; email_verifications: { id: string; code_hash: string; attempts: number; expires_at: string }[] }[] }>(
    `query($email: String!, $now: timestamptz!) {
      users(where: { email: { _eq: $email } }, limit: 1) {
        id role status email_verified_at
        email_verifications(where: { used_at: { _is_null: true }, expires_at: { _gt: $now } }, order_by: { created_at: desc }, limit: 1) { id code_hash attempts expires_at }
      }
    }`,
    { email, now: new Date().toISOString() },
  );
  const user = found.users[0];
  const pending = user?.email_verifications[0];
  if (!user || !pending) {
    await spendTimeLikeAPasswordCheck(code);
    return { ok: false, reason: "expired" };
  }

  const expected = Buffer.from(pending.code_hash);
  const given = Buffer.from(codeHash(user.id, code));
  const matches = expected.length === given.length && timingSafeEqual(expected, given);
  if (!matches) {
    await asBackend(
      `mutation($id: uuid!, $now: timestamptz!) {
        update_email_verifications_by_pk(pk_columns: { id: $id }, _inc: { attempts: 1 }) { id }
        update_email_verifications(where: { id: { _eq: $id }, attempts: { _gte: ${MAX_CODE_ATTEMPTS} } }, _set: { used_at: $now }) { affected_rows }
      }`,
      { id: pending.id, now: new Date().toISOString() },
    );
    return { ok: false, reason: pending.attempts + 1 >= MAX_CODE_ATTEMPTS ? "expired" : "wrong" };
  }

  const claimed = await asBackend<{ update_email_verifications: { affected_rows: number } }>(
    `mutation($id: uuid!, $now: timestamptz!) { update_email_verifications(where: { id: { _eq: $id }, used_at: { _is_null: true } }, _set: { used_at: $now }) { affected_rows } }`,
    { id: pending.id, now: new Date().toISOString() },
  );
  if (claimed.update_email_verifications.affected_rows !== 1) return { ok: false, reason: "expired" };
  await asBackend(`mutation($id: uuid!, $now: timestamptz!) { update_users_by_pk(pk_columns: { id: $id }, _set: { email_verified_at: $now }) { id } }`, { id: user.id, now: new Date().toISOString() });
  return { ok: true, userId: user.id, role: appRole[user.role] === "vet" ? "vet" : (appRole[user.role] as "buyer" | "seller" | "admin"), status: user.status };
};

/* ---------- Forgotten passwords ---------- */

const RESET_TTL_MINUTES = 60;
const RESET_LIMIT_PER_HOUR = 3;

/**
 * Creates a single-use reset link for the account and sends it. Does nothing when the email is unknown or has
 * asked too often, and the caller cannot tell which, so this never reveals who has an account.
 */
export const requestPasswordReset = async (email: string): Promise<string | undefined> => {
  const found = await asBackend<{ users: { id: string; recent: { aggregate: { count: number } } }[] }>(
    `query($email: String!, $since: timestamptz!) {
      users(where: { email: { _eq: $email } }, limit: 1) {
        id
        recent: password_reset_tokens_aggregate(where: { created_at: { _gte: $since } }) { aggregate { count } }
      }
    }`,
    { email, since: new Date(Date.now() - 60 * 60_000).toISOString() },
  );
  const user = found.users[0];
  if (!user || user.recent.aggregate.count >= RESET_LIMIT_PER_HOUR) return undefined;

  const token = generateResetToken();
  // Only the newest link works: earlier unused ones are closed first.
  await asBackend(
    `mutation($id: uuid!, $hash: String!, $expires: timestamptz!, $now: timestamptz!) {
      update_password_reset_tokens(where: { user_id: { _eq: $id }, used_at: { _is_null: true } }, _set: { used_at: $now }) { affected_rows }
      insert_password_reset_tokens_one(object: { user_id: $id, token_hash: $hash, expires_at: $expires }) { id }
    }`,
    { id: user.id, hash: hashResetToken(token), expires: new Date(Date.now() + RESET_TTL_MINUTES * 60_000).toISOString(), now: new Date().toISOString() },
  );
  await sendPasswordResetEmail(email, `${appUrl()}/reset-password?token=${token}`);
  return `/reset-password?token=${token}`;
};

/** Whether a link is still usable. Used to show the form or a clear message. */
export const resetTokenIsValid = async (token: string): Promise<boolean> => {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  await connection();
  const data = await asBackend<{ password_reset_tokens: { id: string }[] }>(
    `query($hash: String!, $now: timestamptz!) { password_reset_tokens(where: { token_hash: { _eq: $hash }, used_at: { _is_null: true }, expires_at: { _gt: $now } }, limit: 1) { id } }`,
    { hash: hashResetToken(token), now: new Date().toISOString() },
  );
  return data.password_reset_tokens.length === 1;
};

/** Sets the new password if the link is valid. The link works once, and the account is unlocked. */
export const resetPassword = async (token: string, password: string): Promise<boolean> => {
  const now = new Date().toISOString();
  const data = await asBackend<{ password_reset_tokens: { id: string; user_id: string }[] }>(
    `query($hash: String!, $now: timestamptz!) { password_reset_tokens(where: { token_hash: { _eq: $hash }, used_at: { _is_null: true }, expires_at: { _gt: $now } }, limit: 1) { id user_id } }`,
    { hash: hashResetToken(token), now },
  );
  const link = data.password_reset_tokens[0];
  if (!link) return false;

  const passwordHash = await hashPassword(password);
  // Closing the link first, with its own condition, means two requests with the same link cannot both succeed.
  const claimed = await asBackend<{ update_password_reset_tokens: { affected_rows: number } }>(
    `mutation($id: uuid!, $now: timestamptz!) { update_password_reset_tokens(where: { id: { _eq: $id }, used_at: { _is_null: true } }, _set: { used_at: $now }) { affected_rows } }`,
    { id: link.id, now },
  );
  if (claimed.update_password_reset_tokens.affected_rows !== 1) return false;

  await asBackend(
    `mutation($id: uuid!, $hash: String!, $now: timestamptz!) {
      update_users_by_pk(pk_columns: { id: $id }, _set: { password_hash: $hash, failed_logins: 0, locked_until: null }) { id }
      update_password_reset_tokens(where: { user_id: { _eq: $id }, used_at: { _is_null: true } }, _set: { used_at: $now }) { affected_rows }
    }`,
    { id: link.user_id, hash: passwordHash, now },
  );
  return true;
};

export type AuthResult =
  | { ok: true; userId: string; role: AppRole }
  | { ok: false; reason: "invalid" | "locked" | "pending" | "blocked" | "unverified" };

/**
 * Signs in a person whose email Google has just confirmed. There is no password to check, so it only lets in an account that already exists:
 * Google sign-in is for logging in, not for creating accounts. Google proving the email also counts as confirming it.
 */
export const authenticateGoogleEmail = async (email: string): Promise<AuthResult | { ok: false; reason: "no-account" }> => {
  const found = await asBackend<{ users: { id: string; role: string; status: string; email_verified_at: string | null }[] }>(
    `query($email: String!) { users(where: { email: { _eq: $email } }, limit: 1) { id role status email_verified_at } }`,
    { email: email.trim().toLowerCase() },
  );
  const user = found.users[0];
  if (!user) return { ok: false, reason: "no-account" };
  if (user.status !== "pending" && user.status !== "active") return { ok: false, reason: "blocked" };
  const now = new Date().toISOString();
  await asBackend(
    `mutation($id: uuid!, $now: timestamptz!, $verified: timestamptz) { update_users_by_pk(pk_columns: { id: $id }, _set: { last_login_at: $now, last_active_at: $now, email_verified_at: $verified }) { id } }`,
    { id: user.id, now, verified: user.email_verified_at ?? now },
  );
  if (user.status === "pending") return { ok: false, reason: "pending" };
  return { ok: true, userId: user.id, role: appRole[user.role] };
};

interface UserRow {
  id: string;
  role: string;
  status: string;
  email_verified_at: string | null;
  password_hash: string | null;
  failed_logins: number;
  locked_until: string | null;
}

/**
 * Checks an email and password. A wrong email and a wrong password look the same to the caller and take the same
 * time. After five wrong passwords the account is locked for fifteen minutes.
 */
export const authenticate = async (email: string, password: string): Promise<AuthResult> => {
  const found = await asBackend<{ users: UserRow[] }>(
    `query($email: String!) { users(where: { email: { _eq: $email } }, limit: 1) { id role status email_verified_at password_hash failed_logins locked_until } }`,
    { email },
  );
  const user = found.users[0];

  if (!user?.password_hash) {
    await spendTimeLikeAPasswordCheck(password);
    return { ok: false, reason: "invalid" };
  }
  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) return { ok: false, reason: "locked" };

  if (!(await verifyPassword(password, user.password_hash))) {
    const bumped = await asBackend<{ update_users_by_pk: { failed_logins: number } }>(
      `mutation($id: uuid!) { update_users_by_pk(pk_columns: { id: $id }, _inc: { failed_logins: 1 }) { failed_logins } }`,
      { id: user.id },
    );
    if (bumped.update_users_by_pk.failed_logins >= MAX_FAILED_LOGINS) {
      await asBackend(
        `mutation($id: uuid!, $until: timestamptz!) { update_users_by_pk(pk_columns: { id: $id }, _set: { failed_logins: 0, locked_until: $until }) { id } }`,
        { id: user.id, until: new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() },
      );
      return { ok: false, reason: "locked" };
    }
    return { ok: false, reason: "invalid" };
  }

  // The password is right, so it is safe to say why an account cannot sign in.
  if (user.status !== "pending" && user.status !== "active") return { ok: false, reason: "blocked" };
  if (!user.email_verified_at) return { ok: false, reason: "unverified" };
  if (user.status === "pending") return { ok: false, reason: "pending" };

  await asBackend(
    `mutation($id: uuid!, $now: timestamptz!) { update_users_by_pk(pk_columns: { id: $id }, _set: { failed_logins: 0, locked_until: null, last_login_at: $now, last_active_at: $now }) { id } }`,
    { id: user.id, now: new Date().toISOString() },
  );
  return { ok: true, userId: user.id, role: appRole[user.role] };
};
