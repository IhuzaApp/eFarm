/**
 * Sample escrow data, used only to seed the database (npm run hasura:seed). The app itself never reads this file:
 * held payments, their codes and releases live in the database and are handled on the server.
 *
 * When a buyer pays for an order, the money is held, not sent to the seller. The buyer receives a confirmation
 * code. After the animals are received, the buyer gives that code to the seller, and entering it releases the
 * payment to the seller's wallet. An admin can also release (or refund) a held payment manually.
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
  /** Six digits. The seed stores only a hash and an encrypted copy of it. */
  code: string;
  heldSince: string;
  status: EscrowStatus;
  releasedBy?: ReleasedBy;
  releasedAt?: string;
  note?: string;
  /** Registry animal that moves to the buyer when the payment is released. */
  transfer?: { animalId: string; newOwner: string };
}

export const escrowRecords: EscrowRecord[] = [
  { orderId: "EF-1042", item: "Bella, German Shepherd (purchase)", buyer: "John Smith", seller: "Elite Guard Dogs", amount: 1500, code: "483912", heldSince: "2026-12-11", status: "Held" },
  { orderId: "FO-3021", item: "Cobb 500 day-old broiler chicks, 120", buyer: "Aline M.", seller: "Green Valley Farm", amount: 159, code: "720455", heldSince: "2026-12-13", status: "Held" },
  { orderId: "FO-3022", item: "Cobb 500 day-old broiler chicks, 80", buyer: "Eric N.", seller: "Green Valley Farm", amount: 96, code: "118267", heldSince: "2026-12-12", status: "Held" },
  { orderId: "FO-3023", item: "Large White weaner piglets, 4", buyer: "Grace K.", seller: "Green Valley Farm", amount: 320, code: "905731", heldSince: "2026-12-11", status: "Held" },
  { orderId: "FO-3029", item: "Large White weaner piglets, 2", buyer: "John Smith", seller: "Green Valley Farm", amount: 130, code: "264801", heldSince: "2026-12-12", status: "Held", transfer: { animalId: "EF-PIG-0304", newOwner: "John Smith" } },
  { orderId: "FO-3028", item: "Cobb 500 day-old broiler chicks, 100", buyer: "Jean B.", seller: "Green Valley Farm", amount: 150, code: "355018", heldSince: "2026-12-04", status: "Held", note: "Dispute open: payment stays held until it is resolved" },
  { orderId: "EF-0988", item: "Luna, Siamese cat (purchase)", buyer: "John Smith", seller: "Feline Friends", amount: 500, code: "671204", heldSince: "2025-11-01", status: "Released", releasedBy: "Buyer code", releasedAt: "2025-11-02" },
];
