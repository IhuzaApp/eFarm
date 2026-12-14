/**
 * Escrow: when a buyer pays for an order, the money is held, not sent to the seller.
 * The buyer receives a confirmation code. After the animals are received, the buyer gives that code
 * to the seller, and entering it releases the payment to the seller's wallet.
 * An admin can also release (or refund) a held payment manually.
 *
 * Demo data only. Online payments are not enabled, and in production the code would be stored
 * hashed and checked on the server, never shipped to the browser.
 */
export type EscrowStatus = "Held" | "Released" | "Refunded";
export type ReleasedBy = "Buyer code" | "Admin";

export interface EscrowRecord {
  orderId: string;
  item: string;
  buyer: string;
  seller: string;
  /** Amount held for the order, including delivery. */
  amount: number;
  /** Six digits. Shown to the buyer, and to admins only after an audited reveal. */
  code: string;
  heldSince: string;
  status: EscrowStatus;
  releasedBy?: ReleasedBy;
  releasedAt?: string;
  note?: string;
  /** Registry animal that moves to the buyer when the payment is released. */
  transfer?: { animalId: string; newOwner: string };
}

export const MAX_CODE_ATTEMPTS = 3;
export const SELLER_FEE_RATE = 0.05;

export const escrowRecords: EscrowRecord[] = [
  { orderId: "PC-1042", item: "Bella, German Shepherd (purchase)", buyer: "John Smith", seller: "Elite Guard Dogs", amount: 1500, code: "483912", heldSince: "2026-12-11", status: "Held" },
  { orderId: "FO-3021", item: "Cobb 500 day-old broiler chicks, 120", buyer: "Aline M.", seller: "Green Valley Farm", amount: 159, code: "720455", heldSince: "2026-12-13", status: "Held" },
  { orderId: "FO-3022", item: "Cobb 500 day-old broiler chicks, 80", buyer: "Eric N.", seller: "Green Valley Farm", amount: 96, code: "118267", heldSince: "2026-12-12", status: "Held" },
  { orderId: "FO-3023", item: "Large White weaner piglets, 4", buyer: "Grace K.", seller: "Green Valley Farm", amount: 320, code: "905731", heldSince: "2026-12-11", status: "Held" },
  { orderId: "FO-3029", item: "Large White weaner piglets, 2", buyer: "John Smith", seller: "Green Valley Farm", amount: 130, code: "264801", heldSince: "2026-12-12", status: "Held", transfer: { animalId: "PC-PIG-0304", newOwner: "John Smith" } },
  { orderId: "FO-3028", item: "Cobb 500 day-old broiler chicks, 100", buyer: "Jean B.", seller: "Green Valley Farm", amount: 150, code: "355018", heldSince: "2026-12-04", status: "Held", note: "Dispute open: payment stays held until it is resolved" },
  { orderId: "PC-0988", item: "Luna, Siamese cat (purchase)", buyer: "John Smith", seller: "Feline Friends", amount: 500, code: "671204", heldSince: "2025-11-01", status: "Released", releasedBy: "Buyer code", releasedAt: "2025-11-02" },
];

export const getEscrow = (orderId: string): EscrowRecord | undefined => escrowRecords.find((e) => e.orderId === orderId);

/** "483912" becomes "483-912". */
export const formatCode = (code: string): string => `${code.slice(0, 3)}-${code.slice(3)}`;

/** Accepts the code with or without a dash or spaces. */
export const normalizeCode = (input: string): string => input.replace(/[^0-9]/g, "");

/** What the seller receives after the platform fee. */
export const sellerPayout = (amount: number): number => Math.round(amount * (1 - SELLER_FEE_RATE) * 100) / 100;
