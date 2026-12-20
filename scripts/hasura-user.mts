/**
 * Creates an account from the command line, or sets a new password on an existing one. This is how the first
 * admin is made, since admins cannot register themselves.
 *
 *   npm run hasura:user -- --email you@example.com --name "Your Name"            new admin
 *   npm run hasura:user -- --email john.smith@example.com                         set a password on a sample account
 *   npm run hasura:user -- --email you@example.com --name "Your Name" --role vet  other roles
 *
 * The password is asked for without showing it. For scripts, set NEW_USER_PASSWORD instead.
 */
import { createInterface } from "node:readline";
import { passwordRules } from "../src/lib/accounts";
import { hashPassword } from "../src/server/password";

const endpoint = process.env.HASURA_GRAPHQL_ENDPOINT;
const adminSecret = process.env.HASURA_GRAPHQL_ADMIN_SECRET;
if (!endpoint || !adminSecret) throw new Error("Set HASURA_GRAPHQL_ENDPOINT and HASURA_GRAPHQL_ADMIN_SECRET in .env first.");

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const gql = async <T,>(query: string, variables: Record<string, unknown>): Promise<T> => {
  const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", "x-hasura-admin-secret": adminSecret }, body: JSON.stringify({ query, variables }) });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data as T;
};

/** Reads a line without echoing it back. */
const askHidden = (question: string): Promise<string> =>
  new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s) => { if (s.includes(question)) write.call(rl, s); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); });
  });

const email = arg("email")?.trim().toLowerCase();
if (!email) throw new Error('Pass --email, for example: npm run hasura:user -- --email you@example.com --name "Your Name"');

let password = process.env.NEW_USER_PASSWORD;
if (!password) {
  if (!process.stdin.isTTY) throw new Error("No terminal to ask for a password. Set NEW_USER_PASSWORD for this one command.");
  password = await askHidden("Password: ");
}
const checked = passwordRules.safeParse(password);
if (!checked.success) throw new Error(checked.error.issues[0].message);

const passwordHash = await hashPassword(password);
const existing = await gql<{ users: { id: string; role: string }[] }>(`query($e: String!) { users(where: { email: { _eq: $e } }) { id role } }`, { e: email });

if (existing.users[0]) {
  await gql(
    `mutation($e: String!, $h: String!) { update_users(where: { email: { _eq: $e } }, _set: { password_hash: $h, status: "active", failed_logins: 0, locked_until: null, email_verified_at: "now" }) { affected_rows } }`,
    { e: email, h: passwordHash },
  );
  console.log(`Password set for ${email} (${existing.users[0].role}). The account is active.`);
} else {
  const name = arg("name");
  const role = arg("role") ?? "admin";
  if (!name) throw new Error("This email has no account yet. Pass --name to create one.");
  if (!["admin", "buyer", "seller", "veterinarian"].includes(role === "vet" ? "veterinarian" : role)) throw new Error("--role must be admin, buyer, seller or vet.");
  await gql(
    `mutation($o: users_insert_input!) { insert_users_one(object: $o) { id } }`,
    { o: { email, full_name: name, role: role === "vet" ? "veterinarian" : role, status: "active", password_hash: passwordHash, email_verified_at: new Date().toISOString() } },
  );
  console.log(`Created ${role} account for ${email}.`);
}
