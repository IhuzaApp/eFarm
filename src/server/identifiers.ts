import { randomInt } from "node:crypto";
import "server-only";

/** The kinds of ID eFarm can issue. The number is always made here, never typed by a person. */
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I or L, so a number read aloud or from a tag is not mistaken

const pick = (chars: string, length: number): string => Array.from({ length }, () => chars[randomInt(chars.length)]).join("");

/**
 * A new random number for the kind. A microchip is 15 digits starting 900, the range kept for numbers without a manufacturer code,
 * so it can never match a real manufacturer's chip. The caller checks it is unique and asks again if it is not.
 */
export const generateIdentifier = (kind: "Microchip" | "Ear tag" | "Ring" | "Tattoo"): string => {
  switch (kind) {
    case "Microchip": return `900${pick("0123456789", 12)}`;
    case "Ear tag": return `ET-${pick(alphabet, 8)}`;
    case "Ring": return `RG-${pick(alphabet, 8)}`;
    case "Tattoo": return `TT-${pick(alphabet, 6)}`;
  }
};
