/** Rules for held payments that both the server and the screens need. No secrets live here. */

/** Three wrong confirmation codes lock a payment until an admin decides. */
export const MAX_CODE_ATTEMPTS = 3;

/** The fee eFarm keeps when nothing else is set. The live value is the seller fee in the admin settings. */
export const SELLER_FEE_RATE = 0.05;

/** "483912" becomes "483-912". */
export const formatCode = (code: string): string => `${code.slice(0, 3)}-${code.slice(3)}`;

/** Accepts the code with or without a dash or spaces. */
export const normalizeCode = (input: string): string => input.replace(/[^0-9]/g, "");

/** What the seller receives after the platform fee. */
export const sellerPayout = (amount: number, rate: number = SELLER_FEE_RATE): number => Math.round(amount * (1 - rate) * 100) / 100;
