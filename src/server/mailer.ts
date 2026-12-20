import "server-only";

/** Sends email through Resend (set RESEND_API_KEY). Mail is sent from EMAIL_FROM, which must be an address on the domain verified in Resend. */
const FROM = process.env.EMAIL_FROM ?? "eFarm <no-reply@efarm.rw>";
const REPLY_TO = process.env.EMAIL_REPLY_TO;

/** The public address of the site, used to build links in emails. Never taken from the request. */
export const appUrl = (): string => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export interface Mail {
  to: string;
  subject: string;
  /** The message as paragraphs. Each string is one paragraph, already safe to show (plain text, escaped here). */
  paragraphs: string[];
  /** An optional big code, such as a confirmation code. */
  code?: string;
  /** An optional button. */
  action?: { label: string; href: string };
  /** Small print under the message. */
  footnote?: string;
  /** Files to attach, with their content as base64. */
  attachments?: { filename: string; content: string }[];
}

const render = (m: Mail): { html: string; text: string } => {
  const body = m.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#1f2937">${escapeHtml(p)}</p>`).join("");
  const code = m.code ? `<p style="margin:18px 0;font-size:32px;font-weight:800;letter-spacing:8px;text-align:center;color:#047857;background:#ecfdf5;border-radius:14px;padding:14px 0">${escapeHtml(m.code)}</p>` : "";
  const action = m.action ? `<p style="margin:22px 0"><a href="${escapeHtml(m.action.href)}" style="background:#059669;color:#fff;text-decoration:none;font-weight:600;padding:12px 26px;border-radius:999px;display:inline-block">${escapeHtml(m.action.label)}</a></p>` : "";
  const foot = m.footnote ? `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#6b7280">${escapeHtml(m.footnote)}</p>` : "";
  const html = `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#f3f4f6;font-family:Inter,Arial,sans-serif"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:20px;padding:28px"><table role="presentation" style="margin:0 0 18px;border-collapse:collapse"><tr><td style="padding:0 10px 0 0"><img src="${escapeHtml(appUrl())}/logo.png" width="36" height="36" alt="" style="display:block;border-radius:9px"></td><td style="font-size:20px;font-weight:800;color:#047857">eFarm</td></tr></table>${body}${code}${action}${foot}</div><p style="max-width:520px;margin:14px auto 0;font-size:11px;color:#9ca3af;text-align:center">eFarm, animals and their records in Rwanda. You get this email because of activity on your account.</p></body></html>`;
  const text = [...m.paragraphs, m.code ? `Code: ${m.code}` : "", m.action ? `${m.action.label}: ${m.action.href}` : "", m.footnote ?? ""].filter(Boolean).join("\n\n");
  return { html, text };
};

/**
 * Sends one email. Never throws: a mail problem must not stop an order, a payment or a sign-up.
 * Returns whether the provider accepted it. Without RESEND_API_KEY nothing is sent (in development the message is printed instead).
 */
export const sendMail = async (mail: Mail): Promise<boolean> => {
  const key = process.env.RESEND_API_KEY;
  const { html, text } = render(mail);
  if (!key) {
    if (process.env.NODE_ENV !== "production") console.info(`[dev only] Email to ${mail.to}: ${mail.subject}\n${text}`);
    else console.warn("An email was not sent because RESEND_API_KEY is not set.");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [mail.to], subject: mail.subject, html, text, ...(REPLY_TO ? { reply_to: REPLY_TO } : {}), ...(mail.attachments?.length ? { attachments: mail.attachments } : {}) }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) console.error(`Resend refused an email (${res.status}): ${(await res.text()).slice(0, 300)}`);
    return res.ok;
  } catch (error) {
    console.error("Resend could not be reached", error instanceof Error ? error.message : error);
    return false;
  }
};
