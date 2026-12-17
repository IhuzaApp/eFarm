/** What the admin Orders page shows. Built on the server from real orders, payments, wallet entries and the audit log. */

export type OrderTone = "info" | "success" | "warning" | "danger" | "neutral";

export interface AdminOrderRow {
  number: string;
  kind: "order" | "preorder" | "adoption";
  status: string;
  item: string;
  buyer: string;
  seller: string;
  quantity: number;
  total: number;
  placedAt: string;
  disputed: boolean;
  payment?: "held" | "released" | "refunded";
}

export interface TimelineEvent {
  at: string;
  title: string;
  detail?: string;
  tone: OrderTone;
}

export interface AdminOrderDetail {
  number: string;
  kind: AdminOrderRow["kind"];
  status: string;
  item: string;
  itemType?: string;
  quantity: number;
  unitPrice: number;
  deliveryFee: number;
  total: number;
  depositPercent?: number;
  deliveryMethod: string;
  preferredDate?: string;
  deliveryNotes?: string;
  disputeNote?: string;
  placedAt: string;
  updatedAt: string;
  buyer: { name: string; email?: string; phone?: string; city?: string };
  seller: { name: string; kind?: string; place?: string; contact?: { name: string; email?: string; phone?: string } };
  animal?: { id: string; name: string };
  payment?: {
    state: "held" | "released" | "refunded";
    amount: number;
    heldSince: string;
    resolvedAt?: string;
    releasedBy?: "buyer_code" | "admin";
    failedAttempts: number;
    note?: string;
  };
  timeline: TimelineEvent[];
}

export type OrderDetailResult = { ok: true; order: AdminOrderDetail } | { ok: false };

const statusLabels: Record<string, string> = {
  requested: "Requested", reserved: "Reserved", confirmed: "Confirmed", dispatched: "Dispatched", delivered: "Delivered",
  cancelled: "Cancelled", declined: "Declined", disputed: "Disputed", expired: "Expired",
};

export const orderStatusLabel = (status: string): string => statusLabels[status] ?? status;

export const orderStatusTone = (status: string): OrderTone =>
  status === "delivered" ? "success" : status === "declined" || status === "cancelled" || status === "expired" ? "neutral" : status === "disputed" ? "danger" : "info";
