/** What the admin Finance page shows. Built on the server from wallets, payments held, payouts and the ledger. */

export type MoneyResult =
  | "done" | "sending" | "wrong-password" | "locked" | "not-actionable" | "insufficient" | "invalid" | "no-account" | "failed" | "unavailable" | "too-large" | "wrong-gateway";

/** Which side of the money an entry is on, so totals can be added up without double counting. */
export type LedgerGroup = "in" | "fee" | "payout" | "refund" | "escrow";

/** Where the money moved: the wallets, the escrow, or the payment gateway (MTN and card payments). */
export type LedgerChannel = "Wallet" | "Escrow" | "Gateway";

export interface LedgerEntry {
  id: string;
  at: string;
  label: string;
  group: LedgerGroup;
  party: string;
  partyKind: "Seller" | "Vet" | "Buyer" | "Customer";
  /** Which wallet an entry belongs to, when it moved wallet money. */
  walletKey?: string;
  reference?: string;
  description: string;
  /** Signed: money in is positive, fees, payouts and refunds out of a wallet are negative. */
  amount: number;
  status: string;
  channel: LedgerChannel;
}

export interface WalletRow {
  key: string;
  kind: "seller" | "vet";
  /** The seller's ID, or the vet's user ID. */
  ownerId: string;
  name: string;
  email?: string;
  /** Ready to pay out: completed entries added up. */
  available: number;
  /** Held for orders or visits that are not finished yet. It becomes available once the buyer gives their code. */
  held: number;
  earned: number;
  fees: number;
  paidOut: number;
  lastActivity?: string;
}

export interface PayoutRow {
  id: string;
  code: string;
  ownerName: string;
  ownerKind: "seller" | "vet";
  amount: number;
  /** The fixed payout fee eFarm keeps. The person receives the amount less this. */
  fee: number;
  status: "pending" | "approved" | "processing" | "paid" | "rejected";
  requestedAt: string;
  resolvedAt?: string;
  /** The mobile money number it goes to, masked except the last four digits. */
  account?: string;
  /** Why the last try failed, when it did. */
  failure?: string;
  /** Mobile money is sent through a gateway. A bank transfer is sent by an admin by hand. */
  method: "mobile_money" | "bank";
  /** The mobile money network of the number, so an Airtel payout is never offered to AzamPay. */
  network?: "mtn" | "airtel";
  /** More than eFarm sends through a gateway in one payout, so it has to be sent by hand. */
  overLimit: boolean;
  /** The bank details to pay, only while the payout is still waiting to be paid. */
  bank?: { accountName: string; bankName: string; bankCountry: string; accountNumber: string; swiftCode: string; branch?: string };
}

/** A payment being returned through the gateway, or one whose return failed and needs a person. */
export interface GatewayRefund {
  id: string;
  reference: string;
  method: "mtn" | "airtel" | "card";
  amount: number;
  status: "pending" | "failed";
  note?: string;
}

export interface HeldVetBooking {
  number: string;
  vet: string;
  customer: string;
  service: string;
  amount: number;
  status: "requested" | "confirmed";
  failedAttempts: number;
  heldSince: string;
}

/** One fee eFarm earned, or one cost it paid to a gateway. */
export type FeeKind = "seller_fee" | "vet_fee" | "buyer_fee" | "cancel_fee" | "payout_fee" | "gateway_cost";

export interface FeeEntry {
  id: string;
  at: string;
  kind: FeeKind;
  /** Always positive. Gateway costs are subtracted when totals are worked out. */
  amount: number;
  reference?: string;
}

export const feeKindLabel: Record<FeeKind, string> = {
  seller_fee: "Seller fee",
  vet_fee: "Vet fee",
  buyer_fee: "Buyer service fee",
  cancel_fee: "Cancellation fees",
  payout_fee: "Payout fees",
  gateway_cost: "Gateway collection cost (estimate)",
};

export interface FinanceData {
  wallets: WalletRow[];
  payouts: PayoutRow[];
  ledger: LedgerEntry[];
  fees: FeeEntry[];
  heldBookings: HeldVetBooking[];
  refunds: GatewayRefund[];
}

/* ---------- Periods for the filter ---------- */

export type PeriodId = "30d" | "this-month" | "last-month" | "3m" | "year" | "all" | "month";

export const periodOptions: { id: PeriodId; label: string }[] = [
  { id: "30d", label: "Last 30 days" },
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "3m", label: "Last 3 months" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
  { id: "month", label: "Pick a month…" },
];

/** The start (included) and end (excluded) of a period, as ISO times. `null` means no limit. */
export const periodRange = (id: PeriodId, now: Date, month?: string): { from: string | null; to: string | null } => {
  const day = 86_400_000;
  const startOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toISOString();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  switch (id) {
    case "30d": return { from: new Date(now.getTime() - 30 * day).toISOString(), to: null };
    case "this-month": return { from: startOfMonth(y, m), to: null };
    case "last-month": return { from: startOfMonth(y, m - 1), to: startOfMonth(y, m) };
    case "3m": return { from: startOfMonth(y, m - 2), to: null };
    case "year": return { from: startOfMonth(y, 0), to: null };
    case "month": {
      const [yy, mm] = (month ?? "").split("-").map(Number);
      return yy && mm ? { from: startOfMonth(yy, mm - 1), to: startOfMonth(yy, mm) } : { from: null, to: null };
    }
    default: return { from: null, to: null };
  }
};

export const inRange = (iso: string, range: { from: string | null; to: string | null }): boolean =>
  (range.from === null || iso >= range.from) && (range.to === null || iso < range.to);
