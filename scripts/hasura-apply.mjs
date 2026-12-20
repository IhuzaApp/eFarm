/**
 * Applies the SQL files in hasura/migrations to the Hasura database, then tracks the eFarm
 * tables and their relationships so they are available through GraphQL.
 *
 * Usage: npm run hasura:apply
 * Reads HASURA_GRAPHQL_ENDPOINT and HASURA_GRAPHQL_ADMIN_SECRET from .env. Never commit that file.
 * Safe to re-run. It does not touch tables that are not listed below.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const endpoint = process.env.HASURA_GRAPHQL_ENDPOINT;
const adminSecret = process.env.HASURA_GRAPHQL_ADMIN_SECRET;
if (!endpoint || !adminSecret) {
  console.error("Set HASURA_GRAPHQL_ENDPOINT and HASURA_GRAPHQL_ADMIN_SECRET in .env first.");
  process.exit(1);
}
const origin = new URL(endpoint).origin;

const tables = [
  "users", "vet_profiles", "sellers", "animal_categories", "animals", "animal_records", "health_certificates",
  "animal_quantity_changes", "appointments", "animal_access_log", "listings", "listing_images",
  "listing_delivery_options", "favorites", "orders", "escrow_payments", "wallet_transactions", "payouts",
  "animal_ownership_history", "audit_log",   "vet_services", "vet_bookings", "password_reset_tokens", "media_files",
  "payment_attempts", "payment_events", "gateway_settings", "gateway_health", "gateway_checks", "platform_settings", "identity_checks", "email_verifications", "payout_accounts", "receipts",
];
const views = ["seller_wallet_balances"];

const post = async (route, body) => {
  const res = await fetch(`${origin}${route}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-hasura-admin-secret": adminSecret },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${route} ${res.status}: ${JSON.stringify(json).slice(0, 600)}`);
  return json;
};

const runSql = (sql) => post("/v2/query", { type: "run_sql", args: { source: "default", sql } });

// 1. Schema
const dir = path.join(import.meta.dirname, "..", "hasura", "migrations");
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
for (const file of files) {
  await runSql(await readFile(path.join(dir, file), "utf8"));
  console.log(`applied ${file}`);
}

// 2. Track tables and views
const table = (name) => ({ schema: "public", name });
const tracked = await post("/v1/metadata", {
  type: "bulk_keep_going",
  args: [...tables, ...views].map((name) => ({ type: "pg_track_table", args: { source: "default", table: table(name) } })),
});
const trackFailures = tracked.filter((r) => r.code && r.code !== "already-tracked");
if (trackFailures.length) throw new Error(`Could not track: ${JSON.stringify(trackFailures)}`);

// 3. Relationships from the foreign keys
const fkRows = (await runSql(`
  select c.conrelid::regclass::text as tbl, a.attname as col, c.confrelid::regclass::text as ref
  from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
  where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1
  order by 1, 2
`)).result.slice(1);

const clean = (s) => s.replaceAll('"', "").replace(/^public\./, "");
const fks = fkRows.map(([tbl, col, ref]) => ({ tbl: clean(tbl), col, ref: clean(ref) })).filter((f) => tables.includes(f.tbl) && tables.includes(f.ref));
const perPair = new Map();
for (const f of fks) perPair.set(`${f.tbl}>${f.ref}`, (perPair.get(`${f.tbl}>${f.ref}`) ?? 0) + 1);

// These columns are unique, so the link from the other side is one row, not a list.
const oneToOne = new Set(["escrow_payments.order_id", "vet_profiles.user_id"]);

// Name a link after its column without the "_id" ending. A column such as accessed_by has none, so it gets "_user".
const relName = (col) => (col.endsWith("_id") ? col.slice(0, -3) : `${col}_user`);

const relationships = fks.flatMap((f) => {
  const forward = {
    type: "pg_create_object_relationship",
    args: { source: "default", table: table(f.tbl), name: relName(f.col), using: { foreign_key_constraint_on: f.col } },
  };
  if (oneToOne.has(`${f.tbl}.${f.col}`)) {
    return [
      forward,
      { type: "pg_drop_relationship", args: { source: "default", table: table(f.ref), relationship: f.tbl } },
      {
        type: "pg_create_object_relationship",
        args: { source: "default", table: table(f.ref), name: f.tbl.replace(/s$/, ""), using: { foreign_key_constraint_on: { table: table(f.tbl), column: f.col } } },
      },
    ];
  }
  return [
    forward,
    {
      type: "pg_create_array_relationship",
      args: {
        source: "default",
        table: table(f.ref),
        name: perPair.get(`${f.tbl}>${f.ref}`) === 1 ? f.tbl : `${f.tbl}_by_${relName(f.col)}`,
        using: { foreign_key_constraint_on: { table: table(f.tbl), column: f.col } },
      },
    },
  ];
});
const rel = await post("/v1/metadata", { type: "bulk_keep_going", args: relationships });
const relFailures = rel.filter((r) => r.code && !["already-exists", "not-exists"].includes(r.code));
if (relFailures.length) throw new Error(`Could not create relationships: ${JSON.stringify(relFailures).slice(0, 800)}`);

// A view has no foreign key, so link the wallet balances to their seller by hand.
await post("/v1/metadata", {
  type: "bulk_keep_going",
  args: [
    { type: "pg_create_object_relationship", args: { source: "default", table: table("seller_wallet_balances"), name: "seller", using: { manual_configuration: { remote_table: table("sellers"), column_mapping: { seller_id: "id" } } } } },
    { type: "pg_create_object_relationship", args: { source: "default", table: table("sellers"), name: "wallet", using: { manual_configuration: { remote_table: table("seller_wallet_balances"), column_mapping: { id: "seller_id" } } } } },
  ],
});

console.log(`tracked ${tables.length} tables, ${views.length} view, ${fks.length} foreign keys (${relationships.length} relationships)`);

// 4. Functions that move money and animals. They are exposed as mutations, but no role is granted them,
// so only the server (using the admin secret) can call them.
const functions = [
  "release_escrow", "refund_escrow", "record_failed_code_attempt", "decide_order",
  "decide_vet_booking", "complete_vet_booking", "cancel_vet_booking", "record_failed_booking_code",
  "decide_payout", "create_payout", "admin_resolve_vet_booking",
  "settle_payment", "request_payout", "start_payout", "finish_payout", "record_gateway_check", "cancel_order", "expire_unpaid_orders",
];
const fnResult = await post("/v1/metadata", {
  type: "bulk_keep_going",
  args: functions.map((name) => ({
    type: "pg_track_function",
    args: { source: "default", function: { schema: "public", name }, configuration: { exposed_as: "mutation" } },
  })),
});
const fnFailures = fnResult.filter((r) => r.code && r.code !== "already-tracked");
if (fnFailures.length) throw new Error(`Could not track functions: ${JSON.stringify(fnFailures)}`);
console.log(`tracked ${functions.length} functions`);

// 5. Role permissions
const { permissions } = await import("../hasura/permissions.mjs");
const columnRows = (await runSql(`
  select table_name, column_name from information_schema.columns where table_schema = 'public' order by ordinal_position
`)).result.slice(1);
const columnsOf = (tbl) => columnRows.filter(([t]) => t === tbl).map(([, c]) => c);
const resolveColumns = (tbl, spec) =>
  spec === "*" ? columnsOf(tbl) : Array.isArray(spec) ? spec : columnsOf(tbl).filter((c) => !spec.except.includes(c));

const permissionOps = [];
let ruleCount = 0;
for (const [role, byTable] of Object.entries(permissions)) {
  for (const [tbl, rule] of Object.entries(byTable)) {
    ruleCount += 1;
    permissionOps.push(
      { type: "pg_drop_select_permission", args: { source: "default", table: table(tbl), role } },
      {
        type: "pg_create_select_permission",
        args: {
          source: "default",
          table: table(tbl),
          role,
          permission: { columns: resolveColumns(tbl, rule.columns), filter: rule.filter, allow_aggregations: Boolean(rule.allow_aggregations) },
        },
      },
    );
  }
}
const permResult = await post("/v1/metadata", { type: "bulk_keep_going", args: permissionOps });
const permFailures = permResult.filter((r) => r.code && r.code !== "permission-denied" && r.code !== "not-exists");
if (permFailures.length) throw new Error(`Could not set permissions: ${JSON.stringify(permFailures).slice(0, 1200)}`);
console.log(`applied ${ruleCount} select permissions for roles: ${Object.keys(permissions).join(", ")}`);
