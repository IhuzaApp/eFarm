export type PaymentState = "held" | "released" | "refunded";

/** Where the money for an order stands. It never includes the confirmation code. */
export interface Payment {
  state: PaymentState;
  amount: number;
  /** The share of the price that was paid through eFarm. The rest is paid in person. */
  depositPercent: number;
  failedAttempts: number;
  /** Three wrong codes lock the payment until an admin decides. */
  locked: boolean;
  releasedBy?: "buyer_code" | "admin";
  note?: string;
  heldSince: string;
}

export type BuyerOrderStatus = "Requested" | "Approved" | "Meeting scheduled" | "Completed" | "Declined" | "Cancelled" | "Expired";

export interface BuyerOrder {
  id: string;
  title: string;
  emoji: string;
  type: "Purchase" | "Adoption";
  seller: string;
  amount?: number;
  status: BuyerOrderStatus;
  /** The words shown to the buyer, which say what is happening and what to do next. */
  label: string;
  /** How far along: 0 requested, 1 reserved, 2 paid, 3 received. */
  stage: number;
  date: string;
  payment: Payment | null;
  /** What eFarm kept when the buyer cancelled this paid order. */
  cancelFee?: number;
  /** The seller has reserved it and it is waiting for the buyer to pay. */
  payable?: boolean;
  /** When an unpaid reservation is released, as an ISO time. */
  payBy?: string;
  /** The animal that is, or will be, in My animals. */
  animalId?: string;
}

export type SellerOrderStatus = "Requested" | "Reserved" | "Confirmed" | "Dispatched" | "Delivered" | "Cancelled" | "Declined" | "Expired";

export interface SellerOrder {
  id: string;
  date: string;
  kind: "order" | "preorder" | "adoption";
  listingId: string;
  listingTitle: string;
  buyer: string;
  quantity: number;
  unitPrice: number;
  delivery: "platform" | "seller" | "pickup";
  deliveryFee: number;
  depositPercent?: number;
  preferredDate?: string;
  status: SellerOrderStatus;
  payment: Payment | null;
}

export interface WalletTransaction {
  id: string;
  date: string;
  description: string;
  counterparty?: string;
  type: "sale" | "fee" | "payout" | "refund" | "deposit";
  amount: number;
  status: "pending" | "completed" | "failed";
}

export interface WalletSummary {
  available: number;
  pending: number;
  earned: number;
  paidOut: number;
  fees: number;
  /** Total sales per month, oldest first. */
  monthly: { month: string; amount: number }[];
  transactions: WalletTransaction[];
  /** Payments held for this seller's orders. */
  held: HeldPayment[];
}

export interface HeldPayment {
  orderId: string;
  item: string;
  buyer: string;
  seller: string;
  amount: number;
  depositPercent: number;
  /** What the buyer still pays the seller in person. */
  balanceDue: number;
  state: PaymentState;
  failedAttempts: number;
  locked: boolean;
  releasedBy?: "buyer_code" | "admin";
  note?: string;
  heldSince: string;
}

export type CodeResult =
  | { status: "released" }
  | { status: "wrong"; remaining: number }
  | { status: "locked" }
  | { status: "unavailable" }
  | { status: "invalid" };
