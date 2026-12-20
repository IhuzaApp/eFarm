import "server-only";
import { mobileOf } from "@/lib/payments";
import { payoutAccountSchema, type PayoutAccount, type SavePayoutAccountResult } from "@/lib/payout-account";
import { asBackend } from "@/server/hasura";
import { notifyPayoutDetailsChanged } from "@/server/notify";
import { verifyPassword } from "@/server/password";
import type { Session } from "@/server/session";

interface Row {
  method: "mobile_money" | "bank";
  account_name: string;
  mobile_network: "mtn" | "airtel" | null;
  mobile_number: string | null;
  bank_name: string | null;
  bank_country: string | null;
  account_number: string | null;
  swift_code: string | null;
  branch: string | null;
  updated_at: string;
}

const fields = `method account_name mobile_network mobile_number bank_name bank_country account_number swift_code branch updated_at`;

const toAccount = (r: Row): PayoutAccount => ({
  method: r.method,
  accountName: r.account_name,
  mobileNetwork: r.mobile_network ?? undefined,
  mobileNumber: r.mobile_number ?? undefined,
  bankName: r.bank_name ?? undefined,
  bankCountry: r.bank_country ?? undefined,
  accountNumber: r.account_number ?? undefined,
  swiftCode: r.swift_code ?? undefined,
  branch: r.branch ?? undefined,
  updatedAt: r.updated_at,
});

/** Where a seller or vet wants to be paid. Read on the server only, for the owner and for admins who pay them. */
export const getPayoutAccount = async (userId: string): Promise<PayoutAccount | undefined> => {
  const data = await asBackend<{ payout_accounts_by_pk: Row | null }>(`query($id: uuid!) { payout_accounts_by_pk(user_id: $id) { ${fields} } }`, { id: userId });
  return data.payout_accounts_by_pk ? toAccount(data.payout_accounts_by_pk) : undefined;
};

/**
 * Saves the payout details of the signed-in seller or vet. Changing where money goes is the first thing a thief with a stolen
 * session would try, so the account password is asked for every time, and the owner is emailed about the change.
 */
export const savePayoutAccount = async (session: Session | null, raw: unknown): Promise<SavePayoutAccountResult> => {
  if (!session || (session.role !== "seller" && session.role !== "vet")) return { ok: false, error: "Only sellers and vets can add payout details." };
  const parsed = payoutAccountSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;

  const user = await asBackend<{ users_by_pk: { password_hash: string | null } | null }>(`query($id: uuid!) { users_by_pk(id: $id) { password_hash } }`, { id: session.userId });
  const hash = user.users_by_pk?.password_hash;
  if (!hash || !(await verifyPassword(v.password, hash))) return { ok: false, error: "That password is not right.", fieldErrors: { password: "That password is not right." } };

  const mobile = v.method === "mobile_money" ? mobileOf(v.mobileNumber) : undefined;
  const row = {
    user_id: session.userId,
    method: v.method,
    account_name: v.accountName,
    mobile_network: mobile?.method ?? null,
    mobile_number: mobile?.msisdn ?? null,
    bank_name: v.method === "bank" ? v.bankName : null,
    bank_country: v.method === "bank" ? v.bankCountry : null,
    account_number: v.method === "bank" ? v.accountNumber.replace(/\s+/g, "") : null,
    swift_code: v.method === "bank" ? v.swiftCode.toUpperCase() : null,
    branch: v.method === "bank" && v.branch ? v.branch : null,
    updated_at: new Date().toISOString(),
  };
  await asBackend(
    `mutation($o: payout_accounts_insert_input!, $a: audit_log_insert_input!) {
      insert_payout_accounts_one(object: $o, on_conflict: { constraint: payout_accounts_pkey, update_columns: [method, account_name, mobile_network, mobile_number, bank_name, bank_country, account_number, swift_code, branch, updated_at] }) { user_id }
      insert_audit_log_one(object: $a) { id }
    }`,
    { o: row, a: { actor_user_id: session.userId, actor_name: session.name, action: "Changed payout details", target: v.method === "bank" ? "Bank account" : "Mobile money", area: "Finance" } },
  );
  notifyPayoutDetailsChanged(session.userId);
  return { ok: true };
};
