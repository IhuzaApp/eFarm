import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Cryptography for the server. Keys come from APP_SECRET. Until that is set, they are derived from the Hasura
 * admin secret, so nothing extra is needed locally. Set APP_SECRET to its own long random value in production.
 * Never import this from a client component.
 */
const secret = (): string => {
  const value = process.env.APP_SECRET ?? process.env.HASURA_GRAPHQL_ADMIN_SECRET;
  if (!value) throw new Error("Set APP_SECRET (or HASURA_GRAPHQL_ADMIN_SECRET) on the server.");
  return value;
};

// The salt is a fixed internal value. Changing it would make every stored confirmation code unreadable.
const keyFor = (purpose: string): Buffer => Buffer.from(hkdfSync("sha256", secret(), "petconnect", purpose, 32));

const equal = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Six random digits. */
export const generateCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** The code is bound to its order, so a copied hash cannot be used on another order. */
export const hashCode = (orderId: string, code: string): string =>
  createHmac("sha256", keyFor("escrow-code-hash")).update(`${orderId}:${code}`).digest("hex");

export const codeMatches = (orderId: string, code: string, hash: string): boolean => equal(hashCode(orderId, code), hash);

/** Reversible copy, so the buyer can look their code up again. Only ever decrypted on the server. */
export const encryptCode = (code: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor("escrow-code-cipher"), iv);
  const body = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
};

export const decryptCode = (value: string): string => {
  const [iv, tag, body] = value.split(".").map((p) => Buffer.from(p, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", keyFor("escrow-code-cipher"), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
};

/** A random, single-use link token. Only its hash is stored. */
export const generateResetToken = (): string => randomBytes(32).toString("base64url");
export const hashResetToken = (token: string): string => createHmac("sha256", keyFor("password-reset")).update(token).digest("hex");

/** Signs a payload for a cookie. */
export const sign = (payload: string): string => createHmac("sha256", keyFor("session")).update(payload).digest("base64url");
export const verifySignature = (payload: string, signature: string): boolean => equal(sign(payload), signature);
