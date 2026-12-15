import "server-only";
import { settingsSchema, withDefaults, type PlatformSettings } from "@/lib/settings";
import type { MoneyResult } from "@/lib/finance";
import { asBackend } from "@/server/hasura";
import { confirmPassword } from "@/server/dal/reauth";
import type { Session } from "@/server/session";

/** The fees, percentages and time limits an admin has set. Anything missing or invalid falls back to the defaults. */
export const getSettings = async (): Promise<PlatformSettings> => {
  const data = await asBackend<{ platform_settings_by_pk: { data: unknown } | null }>(`{ platform_settings_by_pk(id: 1) { data } }`);
  return withDefaults(data.platform_settings_by_pk?.data);
};

export type SaveSettingsResult = { ok: true } | { ok: false; error: string; field?: string };

/** An admin changes the rules. They decide how money moves, so this asks for the password and is logged with what changed. */
export const saveSettings = async (session: Session | null, input: unknown, password: unknown): Promise<SaveSettingsResult | MoneyResult> => {
  if (!session || session.role !== "admin") return "not-actionable";
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? "") };
  }
  const check = await confirmPassword(session, password);
  if (check !== "ok") return check === "locked" ? "locked" : "wrong-password";

  const before = await getSettings();
  const after = parsed.data;
  const changed = (Object.keys(after) as (keyof PlatformSettings)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (changed.length === 0) return { ok: true };

  await asBackend(`mutation($d: jsonb!, $u: uuid!) { update_platform_settings_by_pk(pk_columns: { id: 1 }, _set: { data: $d, updated_by: $u, updated_at: "now()" }) { id } }`, { d: after, u: session.userId });
  await asBackend(
    `mutation($o: audit_log_insert_input!) { insert_audit_log_one(object: $o) { id } }`,
    { o: { actor_user_id: session.userId, actor_name: session.name, action: "Changed fees and rules", target: changed.map((k) => `${k} ${JSON.stringify(before[k])} to ${JSON.stringify(after[k])}`).join("; ").slice(0, 400), area: "Settings" } },
  );
  return { ok: true };
};
