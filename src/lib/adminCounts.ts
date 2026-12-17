/** What the database reports as waiting for an admin. The admin layout reads it on the server and passes it down. */
export interface ServerCounts {
  /** Payments held for an order. */
  held: number;
  /** Animals offered for sale that need verifying. */
  animals: number;
  /** Veterinarians waiting to be approved. */
  vets: number;
  /** Orders under dispute. */
  orders: number;
  /** Payout requests waiting for a decision. */
  payouts: number;
  sellers: number;
  users: number;
  listings: number;
  records: number;
}

export const pendingCounts = (server: ServerCounts) => ({
  sellers: server.sellers,
  users: server.users,
  vets: server.vets,
  animals: server.animals,
  listings: server.listings,
  records: server.records,
  /** Payout requests waiting for a decision, plus payments held in escrow. */
  payouts: server.payouts + server.held,
  /** Orders under dispute. */
  orders: server.orders,
});
