import { createHash } from "node:crypto";

/**
 * A stable UUID (version 5 layout) for a sample row. The seed uses it to give every sample row the same ID on
 * every run, and the pages that still show sample listings use it to find the matching database rows.
 */
export const uid = (kind: string, key: string): string => {
// A fixed internal value. Changing it would change every ID made from it, so it keeps the name the project started with.
  const b = createHash("sha1").update(`petconnect|${kind}|${key}`).digest().subarray(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
