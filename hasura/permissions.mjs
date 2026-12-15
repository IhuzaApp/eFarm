/**
 * Hasura permissions per role. The Next.js server calls Hasura with the admin secret plus the caller's
 * x-hasura-role and x-hasura-user-id, so these rules are a second wall behind the server's own checks.
 *
 * Roles: public (signed out), buyer, seller, vet, platform_admin.
 * Writes are not granted to any role here: every change goes through a server action, which checks who is asking.
 * The escrow code columns are never granted to any role. Only the server reads them.
 */
const U = "X-Hasura-User-Id";
const me = { _eq: U };
/** Listings anyone can see. Sold listings stay visible, marked as sold. */
const active = { status: { _in: ["active", "sold"] } };

/** Column sets. `{ except: [...] }` means every column but those. */
const all = "*";
const secretEscrow = ["code_hash", "code_ciphertext"];
const publicSellerCols = ["id", "name", "kind", "city", "district", "about", "rating", "review_count", "verification_status"];
const publicAnimalCols = ["id", "public_id", "name", "category_id", "breed", "kind", "quantity", "gender", "status", "identifier_kind", "identifier_value", "city", "district", "registered_on", "verification_status"];
const publicRecordTypes = ["vaccination", "treatment", "check_up"];

const onListing = (filter) => ({ listing: filter });
const onAnimal = (filter) => ({ animal: filter });
const hasActiveListing = { listings: active };

const publicAnimalRecords = { _and: [onAnimal(hasActiveListing), { record_type: { _in: publicRecordTypes } }] };


/** Rules every signed-in role shares for marketplace data, widened per role below. */
const rule = (columns, filter, extra = {}) => ({ columns, filter, ...extra });

/** Vets who have been approved are listed for everyone. Licence numbers and contact details stay private. */
const listedVet = { role: { _eq: "veterinarian" }, status: { _eq: "active" } };
const bookingSecrets = ["code_hash", "code_ciphertext"];
const vetDirectory = {
  vet_profiles: rule(["user_id", "clinic", "district", "specialties", "about"], { user: listedVet }),
  vet_services: rule(all, { _and: [{ active: { _eq: true } }, { vet: listedVet }] }),
};
/** A customer reads only their own bookings, and the vet's public details on them. */
const myBookings = { vet_bookings: rule({ except: bookingSecrets }, { customer_id: me }) };

const roles = {
  public: {
    ...vetDirectory,
    users: rule(["id", "full_name", "city", "role"], listedVet),
    animal_categories: rule(all, { enabled: { _eq: true } }),
    listings: rule({ except: ["flag_reason"] }, active),
    listing_images: rule(all, onListing(active)),
    listing_delivery_options: rule(all, onListing(active)),
    sellers: rule(publicSellerCols, hasActiveListing),
    animals: rule(publicAnimalCols, hasActiveListing),
    animal_records: rule({ except: ["recorded_by_user_id"] }, publicAnimalRecords),
    health_certificates: rule(all, onAnimal(hasActiveListing)),
  },

  buyer: {
    ...vetDirectory,
    ...myBookings,
    users: rule(["id", "full_name", "role", "city"], { _or: [{ id: me }, listedVet, { animal_access_log: { animal: { owner_user_id: me } } }] }),
    animal_categories: rule(all, { enabled: { _eq: true } }),
    listings: rule({ except: ["flag_reason"] }, { _or: [active, { orders: { buyer_id: me } }] }),
    listing_images: rule(all, onListing({ _or: [active, { orders: { buyer_id: me } }] })),
    listing_delivery_options: rule(all, onListing({ _or: [active, { orders: { buyer_id: me } }] })),
    sellers: rule(publicSellerCols, { _or: [hasActiveListing, { orders: { buyer_id: me } }] }),
    orders: rule(all, { buyer_id: me }),
    escrow_payments: rule({ except: secretEscrow }, { order: { buyer_id: me } }),
    animals: rule(all, { _or: [{ owner_user_id: me }, hasActiveListing] }),
    animal_records: rule(all, { _or: [onAnimal({ owner_user_id: me }), publicAnimalRecords] }),
    health_certificates: rule(all, onAnimal({ _or: [{ owner_user_id: me }, hasActiveListing] })),
    animal_quantity_changes: rule(all, onAnimal({ owner_user_id: me })),
    animal_ownership_history: rule(all, onAnimal({ owner_user_id: me })),
    animal_access_log: rule(all, onAnimal({ owner_user_id: me })),
    appointments: rule(all, { owner_id: me }),
    favorites: rule(all, { user_id: me }),
  },

  seller: {
    ...vetDirectory,
    ...myBookings,
    users: rule(["id", "full_name", "email", "phone", "city", "role", "status"], { _or: [{ id: me }, listedVet, { orders: { seller: { user_id: me } } }] }),
    animal_categories: rule(all, { enabled: { _eq: true } }),
    sellers: rule([...publicSellerCols, "user_id"], { _or: [{ user_id: me }, hasActiveListing] }),
    listings: rule(all, { _or: [{ seller: { user_id: me } }, active] }),
    listing_images: rule(all, onListing({ _or: [{ seller: { user_id: me } }, active] })),
    listing_delivery_options: rule(all, onListing({ _or: [{ seller: { user_id: me } }, active] })),
    orders: rule(all, { seller: { user_id: me } }),
    escrow_payments: rule({ except: secretEscrow }, { order: { seller: { user_id: me } } }),
    wallet_transactions: rule(all, { seller: { user_id: me } }),
    payouts: rule(all, { seller: { user_id: me } }),
    seller_wallet_balances: rule(all, { seller: { user_id: me } }),
    animals: rule(all, { _or: [{ owner_seller: { user_id: me } }, hasActiveListing] }),
    animal_records: rule(all, { _or: [onAnimal({ owner_seller: { user_id: me } }), publicAnimalRecords] }),
    health_certificates: rule(all, onAnimal({ _or: [{ owner_seller: { user_id: me } }, hasActiveListing] })),
    animal_quantity_changes: rule(all, onAnimal({ owner_seller: { user_id: me } })),
    animal_ownership_history: rule(all, onAnimal({ owner_seller: { user_id: me } })),
  },

  // A vet can only read animals whose file they have opened by ID. Opening one is recorded by the server.
  vet: {
    users: rule(["id", "full_name", "email", "role", "status"], { _or: [{ id: me }, { animals: { animal_access_log: { accessed_by: me } } }, { vet_bookings_by_customer: { vet_id: me } }] }),
    vet_profiles: rule(all, { user_id: me }),
    vet_services: rule(all, { vet_id: me }),
    vet_bookings: rule({ except: bookingSecrets }, { vet_id: me }),
    wallet_transactions: rule(all, { vet_id: me }),
    animal_categories: rule(all, { enabled: { _eq: true } }),
    sellers: rule(publicSellerCols, { animals: { animal_access_log: { accessed_by: me } } }),
    animals: rule(all, { animal_access_log: { accessed_by: me } }),
    animal_records: rule(all, onAnimal({ animal_access_log: { accessed_by: me } })),
    health_certificates: rule(all, onAnimal({ animal_access_log: { accessed_by: me } })),
    animal_quantity_changes: rule(all, onAnimal({ animal_access_log: { accessed_by: me } })),
    animal_access_log: rule(all, { accessed_by: me }),
    appointments: rule(all, { vet_id: me }),
  },
};

/**
 * The app's admin role. It is named platform_admin because "admin" is Hasura's built-in superuser role,
 * which sees every column including the escrow secrets and cannot be restricted.
 */
export const adminTables = [
  "users", "vet_profiles", "sellers", "animal_categories", "animals", "animal_records", "health_certificates",
  "animal_quantity_changes", "appointments", "animal_access_log", "listings", "listing_images",
  "listing_delivery_options", "favorites", "orders", "escrow_payments", "wallet_transactions", "payouts",
  "animal_ownership_history", "audit_log", "seller_wallet_balances", "vet_services", "vet_bookings",
];
const secretUserColumns = ["password_hash", "failed_logins", "locked_until"];
roles.platform_admin = Object.fromEntries(
  adminTables.map((t) => [
    t,
    rule(
      t === "escrow_payments" ? { except: secretEscrow } : t === "vet_bookings" ? { except: bookingSecrets } : t === "users" ? { except: secretUserColumns } : all,
      {},
      { allow_aggregations: true },
    ),
  ]),
);

export const permissions = roles;
