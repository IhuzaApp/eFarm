/**
 * Loads the app's sample data into Hasura. Every row gets a deterministic UUID, so running this again does
 * not duplicate anything. Escrow confirmation codes are hashed and encrypted before they are stored.
 *
 * Usage:  npm run hasura:seed            adds anything missing
 *         npm run hasura:seed -- --reset empties the eFarm tables first (never in production)
 */
import { adminPayouts, adminSellers, adminUsers, auditSeed, vetProfiles } from "../src/data/admin";
import { appointments, orders as dashboardOrders, transactions, vaccinations } from "../src/data/dashboard";
import { escrowRecords } from "../src/data/escrow";
import { farmHoldings, farmListings, farmOrders, farms } from "../src/data/farm";
import { mockPets } from "../src/data/mockPets";
import { registryAnimals, registryIdFor, type RegistryAnimal, type RegistryEvent } from "../src/data/registry";
import { encryptCode, hashCode } from "../src/server/crypto";
import { uid } from "../src/server/ids";
import type { HealthProfile } from "../src/types/farm";

const endpoint = process.env.HASURA_GRAPHQL_ENDPOINT;
const adminSecret = process.env.HASURA_GRAPHQL_ADMIN_SECRET;
if (!endpoint || !adminSecret) throw new Error("Set HASURA_GRAPHQL_ENDPOINT and HASURA_GRAPHQL_ADMIN_SECRET in .env first.");
const origin = new URL(endpoint).origin;

type Row = Record<string, unknown>;

const call = async (url: string, body: unknown) => {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-hasura-admin-secret": adminSecret }, body: JSON.stringify(body) });
  const json = (await res.json()) as { errors?: unknown; error?: string; data?: Record<string, unknown>; result?: unknown };
  if (!res.ok || json.errors || json.error) throw new Error(JSON.stringify(json).slice(0, 800));
  return json;
};
const gql = (query: string, variables?: Row) => call(endpoint, { query, variables });
const runSql = (sql: string) => call(`${origin}/v2/query`, { type: "run_sql", args: { source: "default", sql } });

/* ---------- Helpers ---------- */

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const pgArray = (items: readonly string[]) => `{${items.map((i) => `"${i.replace(/(["\\])/g, "\\$1")}"`).join(",")}}`;
/** "Dec 10, 2026" becomes "2026-12-10". */
const isoDate = (text: string) => new Date(`${text} 12:00 UTC`).toISOString().slice(0, 10);

const tableWrites: { table: string; rows: Row[] }[] = [];
const add = (table: string, rows: Row[]) => tableWrites.push({ table, rows });

const insert = async (table: string, rows: Row[]) => {
  if (rows.length === 0) return;
  const pk = table === "favorites" ? "favorites_pkey" : table === "listing_delivery_options" ? "listing_delivery_options_pkey" : `${table}_pkey`;
  const query = `mutation($o:[${table}_insert_input!]!){ insert_${table}(objects:$o, on_conflict:{constraint:${pk}, update_columns:[]}){ affected_rows } }`;
  const res = await gql(query, { o: rows });
  const affected = (res.data?.[`insert_${table}`] as { affected_rows: number }).affected_rows;
  console.log(`${table.padEnd(26)} ${String(affected).padStart(3)} new of ${rows.length}`);
};

/* ---------- Lookups ---------- */

const reset = process.argv.includes("--reset");
if (reset) {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to reset in production.");
  await runSql(`truncate public.audit_log, public.payouts, public.wallet_transactions, public.vet_bookings, public.vet_services, public.escrow_payments, public.animal_ownership_history,
    public.favorites, public.listing_delivery_options, public.listing_images, public.appointments, public.animal_access_log, public.animal_quantity_changes,
    public.health_certificates, public.animal_records, public.orders, public.listings, public.animals, public.sellers, public.vet_profiles, public.users restart identity cascade;
    alter sequence public.animal_public_id_seq restart with 1000; alter sequence public.order_number_seq restart with 1000;`);
  console.log("Emptied the eFarm tables.");
}

const categoryRows = (await gql("{ animal_categories { id slug } }")).data?.animal_categories as { id: string; slug: string }[];
const categoryId = (slugName: string): string => {
  const id = categoryRows.find((c) => c.slug === slugName)?.id;
  if (!id) throw new Error(`Unknown category ${slugName}. Run npm run hasura:apply first.`);
  return id;
};

/* ---------- Users and sellers ---------- */

const users = new Map<string, Row>();
const userIds = new Map<string, string>();

const roleOf = (r: string) => (r === "Veterinarian" ? "veterinarian" : r.toLowerCase());

for (const u of adminUsers) {
  const id = uid("user", u.id);
  userIds.set(u.name, id);
  users.set(id, { id, email: u.email, full_name: u.name, role: roleOf(u.role), status: u.status.toLowerCase(), created_at: `${u.joined}T09:00:00Z`, last_active_at: `${u.lastActive}T09:00:00Z` });
}

/** Finds a user by name, or creates a buyer or seller account for someone the sample data only mentions. */
const ensureUser = (name: string, role: "buyer" | "seller" = "buyer"): string => {
  const known = userIds.get(name) ?? userIds.get([...userIds.keys()].find((n) => matchesShort(n, name)) ?? "");
  if (known) return known;
  const id = uid("user", `name:${name}`);
  userIds.set(name, id);
  users.set(id, { id, email: `${slug(name)}@sample.example`, full_name: name, role, status: "active" });
  return id;
};
/** "Aline M." matches "Aline Mukamana". */
function matchesShort(full: string, short: string): boolean {
  const m = /^(\S+) (\w)\.$/.exec(short);
  return Boolean(m) && full.startsWith(`${m![1]} `) && full.split(" ")[1]?.startsWith(m![2]) === true;
}

const sellers = new Map<string, Row>();
const sellerKind = (k: string) => ({ Breeder: "breeder", Shelter: "rescue", Individual: "individual", Farm: "farm", Hatchery: "farm" })[k] ?? "individual";
const ensureSeller = (name: string, patch: Row = {}): string => {
  const id = uid("seller", name);
  const existing = sellers.get(id);
  const row: Row = { id, user_id: ensureUser(name, "seller"), name, kind: "individual", verification_status: "verified", documents: [], ...existing, ...patch };
  sellers.set(id, row);
  return id;
};

for (const s of adminSellers) {
  ensureSeller(s.name, { kind: sellerKind(s.kind), city: s.city, verification_status: s.status.toLowerCase(), documents: s.documents, created_at: `${s.submitted}T09:00:00Z` });
}
for (const f of Object.values(farms)) {
  ensureSeller(f.name, { kind: "farm", district: f.district, about: f.about, rating: f.rating, verification_status: f.verified ? "verified" : "pending" });
}
for (const p of mockPets) {
  const id = ensureSeller(p.seller.name, { rating: p.seller.rating, city: p.seller.location });
  const row = sellers.get(id)!;
  row.review_count = Math.max(Number(row.review_count ?? 0), p.reviews);
}

/* ---------- Animals, records and health ---------- */

const animalId = (publicId: string) => uid("animal", publicId);
const ownerColumns = (owner: string): Row => (sellers.has(uid("seller", owner)) ? { owner_seller_id: uid("seller", owner) } : { owner_user_id: ensureUser(owner) });

const recordType = (t: RegistryEvent["type"]) => ({ Registered: "registered", Listed: "listed", Ownership: "ownership", Treatment: "treatment", Vaccination: "vaccination", "Check-up": "check_up", Weight: "weight", Quantity: "quantity", Note: "note" })[t];
const vetIdByName = (name: string) => adminUsers.find((u) => u.name === name && u.role === "Veterinarian")?.id;

const records: Row[] = [];
const certificates: Row[] = [];
const quantityChanges: Row[] = [];
const ownershipRows: Row[] = [];

const eventToRecord = (a: RegistryAnimal, e: RegistryEvent): Row => {
  const isVaccination = e.type === "Vaccination";
  const vetId = vetIdByName(e.by);
  // The owner's pets keep their next due dates in the owner dashboard data.
  const due = isVaccination && a.source.type === "owned-pet" ? vaccinations.find((v) => v.petId === a.source.ref && v.name === e.summary) : undefined;
  return {
    id: uid("record", `${a.id}|${e.id}`),
    animal_id: animalId(a.id),
    record_type: recordType(e.type),
    record_date: e.date,
    summary: e.summary,
    vaccine_name: isVaccination ? e.summary.replace(/ \(.*\)$/, "") : null,
    next_due_date: due ? isoDate(due.nextDue) : null,
    scope: isVaccination && /whole batch/.test(e.summary) ? "batch" : null,
    source: e.source,
    recorded_by_user_id: vetId ? uid("user", vetId) : null,
    recorded_by_name: e.by,
    verification_status: e.verified ? "verified" : "unverified",
  };
};

/** Health data that is richer than a timeline entry: next due dates, clinics and pending verification. */
const healthRecords = (a: RegistryAnimal, health: HealthProfile, farmName: string): void => {
  health.vaccinations.forEach((v) => {
    const vetId = vetIdByName(v.vet.name);
    records.push({
      id: uid("record", `${a.id}|${v.id}`), animal_id: animalId(a.id), record_type: "vaccination", record_date: v.date,
      summary: `${v.vaccine} (${v.scope === "batch" ? "whole batch" : "this animal"})`, vaccine_name: v.vaccine, next_due_date: v.nextDue ?? null,
      vet_clinic: v.vet.clinic ?? null, scope: v.scope, details: { vet: v.vet }, source: "vet", recorded_by_user_id: vetId ? uid("user", vetId) : null,
      recorded_by_name: v.vet.name, verification_status: v.status,
    });
  });
  health.treatments.forEach((t) => {
    const vetId = t.vet ? vetIdByName(t.vet.name) : undefined;
    records.push({
      id: uid("record", `${a.id}|${t.id}`), animal_id: animalId(a.id), record_type: "treatment", record_date: t.date, summary: `${t.treatment}: ${t.reason}`,
      vet_clinic: t.vet?.clinic ?? null, details: { treatment: t.treatment, reason: t.reason, notes: t.notes, vet: t.vet ?? null },
      source: t.vet ? "vet" : "seller", recorded_by_user_id: vetId ? uid("user", vetId) : null, recorded_by_name: t.vet?.name ?? farmName,
      verification_status: t.vet ? "verified" : "unverified",
    });
  });
  health.certificates.forEach((c) => {
    certificates.push({ id: uid("certificate", `${a.id}|${c.id}`), animal_id: animalId(a.id), title: c.title, issued_by: c.issuedBy, issued_on: c.issuedOn, file_url: c.fileName, verification_status: c.status });
  });
};

const animalRows: Row[] = [];
const listingAnimalFor = new Map<string, RegistryAnimal>();

for (const a of registryAnimals) {
  const category = categoryId(a.categoryId);
  const status = { "Not for sale": "not_for_sale", "For sale": "for_sale", Adoption: "adoption", Upcoming: "upcoming", Reserved: "reserved", Sold: "sold" }[a.status];
  const pet = a.source.type === "listing-pet" ? mockPets.find((p) => p.id === a.source.ref) : undefined;
  animalRows.push({
    id: animalId(a.id), public_id: a.id, name: a.name, category_id: category, breed: a.breed, kind: a.kind, quantity: a.quantity,
    gender: pet ? pet.gender.toLowerCase() : null, ...ownerColumns(a.owner), status,
    identifier_kind: a.identifier?.kind ?? null, identifier_value: a.identifier?.value ?? null, registered_on: a.registeredOn, verification_status: a.verification.toLowerCase(),
  });

  const listingFarm = a.source.type === "listing-farm" ? farmListings.find((l) => l.id === a.source.ref) : undefined;
  const holding = a.source.type === "holding" ? farmHoldings.find((h) => h.id === a.source.ref) : undefined;
  const timeline = (types: RegistryEvent["type"][]) => a.events.filter((e) => types.includes(e.type));

  if (pet) {
    // The seller lists the vaccines by name. They are the seller's own record, so they start unverified.
    timeline(["Registered", "Listed"]).forEach((e) => records.push(eventToRecord(a, e)));
    pet.vaccinations.forEach((v, i) => records.push({
      id: uid("record", `${a.id}|vac${i}`), animal_id: animalId(a.id), record_type: "vaccination", record_date: "2026-10-20", summary: v, vaccine_name: v,
      source: "seller", recorded_by_name: pet.seller.name, verification_status: "unverified",
    }));
  } else if (listingFarm) {
    timeline(["Registered", "Listed"]).forEach((e) => records.push(eventToRecord(a, e)));
    healthRecords(a, listingFarm.health, listingFarm.farm.name);
  } else if (holding) {
    timeline(["Registered", "Ownership", "Quantity", "Note"]).forEach((e) => records.push(eventToRecord(a, e)));
    healthRecords(a, holding.health, holding.farmName);
    holding.quantityHistory.forEach((c) => {
      const reason = ({ Purchased: "purchased", Sold: "sold", Mortality: "mortality", "Born / hatched": "born_hatched", "Transferred out": "transferred_out", Adjustment: "adjustment" })[c.reason];
      quantityChanges.push({ id: uid("qty", `${a.id}|${c.id}`), animal_id: animalId(a.id), change: c.change, reason, note: c.note ?? null, changed_on: c.date });
    });
    holding.ownership.filter((o) => o.to !== "Present").forEach((o, i) => ownershipRows.push({
      id: uid("ownership", `${a.id}|${i}`), animal_id: animalId(a.id), from_party: o.party, to_party: "John Smith", quantity: o.quantity, verified: o.verified, transferred_at: `${o.to}T12:00:00Z`,
    }));
  } else {
    a.events.forEach((e) => records.push(eventToRecord(a, e)));
  }

  if (a.source.type === "listing-pet" || a.source.type === "listing-farm") listingAnimalFor.set(`${a.source.type}:${a.source.ref}`, a);
  if (a.source.type === "owned-pet") {
    const from = a.events.find((e) => e.type === "Ownership")?.summary.replace(/^Ownership transferred from /, "");
    if (from) ownershipRows.push({ id: uid("ownership", `${a.id}|0`), animal_id: animalId(a.id), from_party: from, to_party: a.owner, quantity: 1, verified: true, transferred_at: `${a.registeredOn}T12:00:00Z` });
  }
}

/* ---------- Listings ---------- */

const listings: Row[] = [];
const images: Row[] = [];
const delivery: Row[] = [];
const listingIdForPet = (petId: string) => uid("listing", `pet:${petId}`);
const listingIdForFarm = (farmId: string) => uid("listing", `farm:${farmId}`);

for (const p of mockPets) {
  const a = listingAnimalFor.get(`listing-pet:${p.id}`);
  const id = listingIdForPet(p.id);
  listings.push({
    id, seller_id: ensureSeller(p.seller.name), animal_id: a ? animalId(a.id) : null, category_id: categoryId(p.category), title: p.name, breed: p.breed,
    description: p.description, age_text: p.age, gender: p.gender.toLowerCase(), purpose: p.isAdoption ? "adoption" : "sale", listing_type: "individual",
    unit_price: p.isAdoption ? null : (p.price ?? null), health_status: p.healthStatus.toLowerCase(), location: p.location, rating: p.rating, review_count: p.reviews,
    is_featured: p.isFeatured, status: "active", listed_on: "2026-11-18",
  });
  [p.image, ...p.images].filter(Boolean).forEach((url, i) => images.push({ id: uid("image", `${id}|${i}`), listing_id: id, url, position: i }));
}

for (const l of farmListings) {
  const a = listingAnimalFor.get(`listing-farm:${l.id}`);
  const id = listingIdForFarm(l.id);
  const base: Row = {
    id, seller_id: ensureSeller(l.farm.name), animal_id: a ? animalId(a.id) : null, category_id: categoryId(l.categoryId), title: l.title, breed: l.breed,
    description: l.description, age_text: l.ageText, purpose: "sale", listing_type: l.type, district: l.farm.district, location: l.farm.district,
    status: l.type === "individual" && l.sold ? "sold" : "active", listed_on: l.listedOn,
  };
  if (l.type === "individual") Object.assign(base, { unit_price: l.price, gender: l.gender.toLowerCase(), min_order: 1, use_case: l.purpose });
  if (l.type === "batch") Object.assign(base, { unit_price: l.pricePerAnimal, min_order: l.minOrder, stock_available: l.stock.available, stock_reserved: l.stock.reserved, stock_sold: l.stock.sold });
  if (l.type === "upcoming") {
    Object.assign(base, {
      unit_price: l.pricePerAnimal, min_order: l.minOrder, expected_kind: l.kind, expected_date: l.expectedDate, expected_latest_date: l.expectedLatestDate ?? null,
      availability: l.availability, expected_quantity: l.expectedQuantity, preordered_quantity: l.preorderedQuantity, deposit_percent: l.depositPercent,
    });
  }
  listings.push(base);
  l.images.forEach((url, i) => images.push({ id: uid("image", `${id}|${i}`), listing_id: id, url, position: i }));
  Object.values(l.delivery).forEach((d) => delivery.push({
    id: uid("delivery", `${id}|${d.method}`), listing_id: id, method: d.method, enabled: d.enabled, fee: d.fee, areas: pgArray(d.areas), lead_time_days: d.leadTimeDays, notes: d.notes ?? null,
  }));
}

/* ---------- Orders, payments and money ---------- */

const orderRows: Row[] = [];
const orderIdFor = (number: string) => uid("order", number);
const farmStatus: Record<string, string> = { Requested: "requested", Reserved: "reserved", Confirmed: "confirmed", Dispatched: "dispatched", Delivered: "delivered", Cancelled: "cancelled" };
const petStatus: Record<string, string> = { Requested: "requested", Approved: "approved", "Meeting scheduled": "meeting_scheduled", Completed: "completed", Declined: "declined" };

for (const o of farmOrders) {
  const l = farmListings.find((x) => x.id === o.listingId)!;
  orderRows.push({
    id: orderIdFor(o.id), order_number: o.id, listing_id: listingIdForFarm(l.id), buyer_id: ensureUser(o.buyer), seller_id: ensureSeller(l.farm.name),
    kind: o.kind, quantity: o.quantity, unit_price: o.unitPrice, delivery_method: o.delivery, delivery_fee: o.deliveryFee, deposit_percent: o.depositPercent ?? null,
    preferred_date: o.preferredDate ?? null, status: farmStatus[o.status], created_at: `${o.date}T09:00:00Z`,
    dispute_note: o.id === "FO-3028" ? "Buyer reports the animals arrived in poor condition" : null,
    animal_id: o.id === "FO-3029" ? animalId(registryIdFor("purchase", "FO-3029") ?? "") : null,
  });
}
for (const o of dashboardOrders) {
  if (orderRows.some((r) => r.order_number === o.id)) continue;
  const pet = mockPets.find((p) => p.name === o.petName)!;
  orderRows.push({
    id: orderIdFor(o.id), order_number: o.id, listing_id: listingIdForPet(pet.id), buyer_id: ensureUser("John Smith"), seller_id: ensureSeller(pet.seller.name),
    kind: o.type === "Adoption" ? "adoption" : "order", quantity: 1, unit_price: o.amount ?? 0, delivery_method: "pickup", delivery_fee: 0, status: petStatus[o.status],
    created_at: `${isoDate(o.date)}T09:00:00Z`,
  });
}

const escrowRows: Row[] = escrowRecords.map((e) => {
  const orderId = orderIdFor(e.orderId);
  return {
    id: uid("escrow", e.orderId), order_id: orderId, amount: e.amount, code_hash: hashCode(orderId, e.code), code_ciphertext: encryptCode(e.code), failed_attempts: 0,
    status: e.status.toLowerCase(), released_by: e.releasedBy === "Admin" ? "admin" : e.releasedBy === "Buyer code" ? "buyer_code" : null, note: e.note ?? null,
    held_since: `${e.heldSince}T09:00:00Z`, resolved_at: e.releasedAt ? `${e.releasedAt}T09:00:00Z` : null,
  };
});

const happyPaws = ensureSeller("Happy Paws Breeder");
const walletRows: Row[] = transactions.map((t) => ({
  id: uid("tx", t.id), seller_id: happyPaws, type: t.type.toLowerCase(), amount: t.amount, status: t.status.toLowerCase(), description: t.description,
  counterparty: t.counterparty ?? null, created_at: `${isoDate(t.date)}T09:00:00Z`,
}));
const payoutRows: Row[] = adminPayouts.map((p) => ({
  id: uid("payout", p.id), seller_id: ensureSeller(p.seller), amount: p.amount, status: p.status.toLowerCase(), requested_at: `${p.requested}T09:00:00Z`,
}));

/* ---------- Admin and owner extras ---------- */

const auditRows: Row[] = auditSeed.map((a) => ({
  id: uid("audit", a.id), actor_user_id: a.actor === "Admin User" ? userIds.get("Admin User") : null, actor_name: a.actor, action: a.action, target: a.target, area: a.area, created_at: a.at,
}));
const appointmentRows: Row[] = appointments.map((a) => {
  const publicId = registryIdFor("owned-pet", a.petId)!;
  const vet = adminUsers.find((u) => u.name === a.vet && u.role === "Veterinarian");
  return {
    id: uid("appointment", a.id), animal_id: animalId(publicId), owner_id: ensureUser("John Smith"), vet_id: vet ? uid("user", vet.id) : null, title: a.title,
    scheduled_at: `${isoDate(a.date)}T${a.time}:00+02:00`,
  };
});
const vetRows: Row[] = Object.entries(vetProfiles).map(([userKey, p]) => ({ user_id: uid("user", userKey), clinic: p.clinic, licence_number: p.licence, district: p.district }));

/* Sample speciality and fees, so the vet directory has something to show. */
const vetOffer: Record<string, { specialties: string[]; about: string; services: [string, string, number, number][] }> = {
  u9: {
    specialties: ["pets", "poultry"],
    about: "Small-animal and poultry clinic. Home visits across Musanze.",
    services: [["Consultation", "Examine and advise", 15000, 60], ["Vaccination", "Per visit, vaccine included", 25000, 60], ["Flock health check", "Poultry flocks on the farm", 40000, 120]],
  },
  u10: {
    specialties: ["cattle", "goats_sheep", "pigs"],
    about: "Livestock vet. Farm visits, herd health and emergencies.",
    services: [["Farm consultation", "Examine and advise", 30000, 90], ["Herd vaccination", "Per visit, vaccine charged separately", 60000, 180], ["Emergency call-out", "Same-day visit", 80000, 120]],
  },
  u13: {
    specialties: ["poultry", "fish"],
    about: "Poultry and fish-farm health.",
    services: [["Consultation", "Examine and advise", 20000, 60]],
  },
};
const vetServiceRows: Row[] = Object.entries(vetOffer).flatMap(([userKey, o]) =>
  o.services.map(([name, description, fee, duration], i) => ({ id: uid("vet-service", `${userKey}-${i}`), vet_id: uid("user", userKey), name, description, fee, duration_minutes: duration })),
);

/* ---------- Write in dependency order ---------- */

add("users", [...users.values()]);
add("vet_profiles", vetRows);
add("vet_services", vetServiceRows);
add("sellers", [...sellers.values()]);
add("animals", animalRows);
add("animal_records", records);
add("health_certificates", certificates);
add("animal_quantity_changes", quantityChanges);
add("animal_ownership_history", ownershipRows);
add("listings", listings);
add("listing_images", images);
add("listing_delivery_options", delivery);
add("appointments", appointmentRows);
add("orders", orderRows);
add("escrow_payments", escrowRows);
add("wallet_transactions", walletRows);
add("payouts", payoutRows);
add("audit_log", auditRows);

for (const { table, rows } of tableWrites) await insert(table, rows);

// Profiles that already exist are not overwritten by the insert above, so fill in an empty speciality here.
for (const [userKey, o] of Object.entries(vetOffer)) {
  await runSql(`update public.vet_profiles set specialties = '{${o.specialties.join(",")}}', about = ${"'" + o.about.replaceAll("'", "''") + "'"} where user_id = '${uid("user", userKey)}' and specialties = '{}'`);
}
console.log("Done.");
