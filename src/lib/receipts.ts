/** What an electronic receipt shows. Stored with the receipt so the PDF and the verification page always agree. */
export type ReceiptKind = "payment" | "earning" | "refund" | "payout";
export type ReceiptRef = "attempt" | "order" | "vet_booking" | "payout";

export interface ReceiptData {
  issuedTo: { name: string; email: string };
  /** The order, booking or payout number this receipt is about. */
  reference: string;
  description: string;
  /** Amounts that add up to the total. Positive adds, negative takes away. */
  lines: { label: string; amount: number }[];
  totalLabel: string;
  total: number;
  paidWith?: string;
  gatewayRef?: string;
  note?: string;
  /** What the status was when this receipt was issued. The verification page shows the status now. */
  statusAtIssue: string;
}

export const receiptTitles: Record<ReceiptKind, string> = {
  payment: "Payment receipt",
  earning: "Earnings receipt",
  refund: "Refund receipt",
  payout: "Payout receipt",
};

/** How a receipt's status reads on the verification page. */
export interface ReceiptStatus {
  label: string;
  tone: "ok" | "wait" | "bad";
  detail?: string;
}
