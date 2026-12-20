import "server-only";
import { randomBytes } from "node:crypto";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { receiptTitles, type ReceiptData, type ReceiptKind, type ReceiptRef, type ReceiptStatus } from "@/lib/receipts";
import { formatMoney } from "@/lib/utils";
import { asBackend } from "@/server/hasura";
import { appUrl } from "@/server/mailer";
import { receiptLogoBase64 } from "@/server/receiptLogo";

export interface ReceiptRow {
  id: string;
  number: string;
  token: string;
  kind: ReceiptKind;
  ref_type: ReceiptRef;
  ref_id: string;
  title: string;
  data: ReceiptData;
  created_at: string;
}

const fields = `id number token kind ref_type ref_id title data created_at`;

export const verifyUrl = (token: string): string => `${appUrl()}/verify/${token}`;

/**
 * Issues the receipt for one event, once. If this event already has a receipt for this person, `created` is false and nothing new
 * should be sent, which is what stops a repeated gateway callback from emailing the same receipt twice.
 */
export const issueReceipt = async (input: { kind: ReceiptKind; userId: string; refType: ReceiptRef; refId: string; data: ReceiptData }): Promise<{ created: boolean; receipt: ReceiptRow }> => {
  const inserted = await asBackend<{ insert_receipts_one: ReceiptRow | null }>(
    `mutation($o: receipts_insert_input!) { insert_receipts_one(object: $o, on_conflict: { constraint: receipts_kind_ref_type_ref_id_user_id_key, update_columns: [] }) { ${fields} } }`,
    { o: { token: randomBytes(16).toString("base64url"), kind: input.kind, user_id: input.userId, ref_type: input.refType, ref_id: input.refId, title: receiptTitles[input.kind], data: input.data } },
  );
  if (inserted.insert_receipts_one) return { created: true, receipt: inserted.insert_receipts_one };
  const existing = await asBackend<{ receipts: ReceiptRow[] }>(
    `query($k: String!, $t: String!, $r: uuid!, $u: uuid!) { receipts(where: { kind: { _eq: $k }, ref_type: { _eq: $t }, ref_id: { _eq: $r }, user_id: { _eq: $u } }, limit: 1) { ${fields} } }`,
    { k: input.kind, t: input.refType, r: input.refId, u: input.userId },
  );
  return { created: false, receipt: existing.receipts[0] };
};

/** A receipt by the secret in its QR code. Undefined when there is none, so a wrong or made-up code shows nothing. */
export const getReceiptByToken = async (token: string): Promise<ReceiptRow | undefined> => {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return undefined;
  const data = await asBackend<{ receipts: ReceiptRow[] }>(`query($t: String!) { receipts(where: { token: { _eq: $t } }, limit: 1) { ${fields} } }`, { t: token });
  return data.receipts[0];
};

/** Where the money stands now, read from the real records, so an old PDF can never claim more than the truth. */
export const receiptStatus = async (r: ReceiptRow): Promise<ReceiptStatus> => {
  if (r.ref_type === "payout") {
    const d = await asBackend<{ payouts_by_pk: { status: string } | null }>(`query($id: uuid!) { payouts_by_pk(id: $id) { status } }`, { id: r.ref_id });
    const s = d.payouts_by_pk?.status;
    if (s === "paid") return { label: "Paid out", tone: "ok", detail: "The money was sent." };
    if (s === "rejected") return { label: "Not paid", tone: "bad", detail: "This payout was not approved." };
    return { label: "On its way", tone: "wait", detail: "The payout has not been confirmed yet." };
  }

  if (r.ref_type === "attempt") {
    const d = await asBackend<{
      payment_attempts_by_pk: { refund_status: string; order: { escrow_payment: { status: string } | null } | null; booking: { payment_status: string } | null } | null;
    }>(`query($id: uuid!) { payment_attempts_by_pk(id: $id) { refund_status order { escrow_payment { status } } booking { payment_status } } }`, { id: r.ref_id });
    const a = d.payment_attempts_by_pk;
    if (!a) return { label: "Not found", tone: "bad" };
    if (r.kind === "refund") {
      if (a.refund_status === "succeeded") return { label: "Refund sent", tone: "ok", detail: "The money was returned to the account that paid." };
      if (a.refund_status === "failed") return { label: "Being retried", tone: "wait", detail: "The first try did not go through. eFarm is sorting it out." };
      return { label: "On its way", tone: "wait", detail: "The refund has been started." };
    }
    if (a.refund_status === "succeeded") return { label: "Refunded", tone: "bad", detail: "This payment was returned to the account that paid." };
    if (a.refund_status === "pending") return { label: "Refund on its way", tone: "wait", detail: "This payment is being returned." };
    const held = a.order?.escrow_payment?.status ?? (a.booking ? ({ held: "held", released: "released", refunded: "refunded" } as Record<string, string>)[a.booking.payment_status] : undefined);
    if (held === "released") return { label: "Paid and completed", tone: "ok", detail: "eFarm released the money to the seller or vet after the buyer confirmed." };
    if (held === "refunded") return { label: "Refunded", tone: "bad", detail: "This payment was returned." };
    return { label: "Paid and held safely", tone: "ok", detail: "eFarm holds this money until you confirm you received your animal or visit." };
  }

  return { label: "Credited to wallet", tone: "ok", detail: "The money is in the wallet and can be withdrawn." };
};

/* ---------- The PDF ---------- */

// The standard PDF fonts only know Latin letters, so anything else is shown as "?" instead of stopping the receipt.
const safe = (text: string): string => text.replace(/[^\x20-\x7E\u00A0-\u00FF\u2022]/g, "?");

const wrap = (text: string, font: PDFFont, size: number, width: number): string[] => {
  const lines: string[] = [];
  let line = "";
  for (const word of safe(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
};

const when = (iso: string): string => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Kigali" }).format(new Date(iso)) + " (Kigali time)";

const money = (n: number): string => (n < 0 ? `- ${formatMoney(Math.abs(n))}` : formatMoney(n));

const drawQr = (page: PDFPage, text: string, x: number, y: number, size: number) => {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = size / (n + 8);
  page.drawRectangle({ x, y, width: size, height: size, color: rgb(1, 1, 1), borderColor: rgb(0.88, 0.9, 0.92), borderWidth: 1 });
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.modules.data[row * n + col]) {
        page.drawRectangle({ x: x + (col + 4) * cell, y: y + size - (row + 5) * cell, width: cell + 0.15, height: cell + 0.15, color: rgb(0.02, 0.18, 0.12) });
      }
    }
  }
};

/** The receipt as a one-page A4 PDF with a QR code that opens the verification page. */
export const receiptPdf = async (r: ReceiptRow): Promise<Uint8Array> => {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${r.title} ${r.number}`);
  pdf.setAuthor("eFarm");
  pdf.setSubject(`${r.title} for ${r.data.reference}`);
  const page = pdf.addPage([595.28, 841.89]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const green = rgb(0.02, 0.47, 0.34);
  const ink = rgb(0.09, 0.11, 0.15);
  const grey = rgb(0.42, 0.45, 0.5);
  const rule = rgb(0.88, 0.9, 0.92);
  const left = 48;
  const right = 595.28 - 48;
  const d = r.data;

  // Header
  const logo = await pdf.embedPng(Buffer.from(receiptLogoBase64, "base64"));
  page.drawImage(logo, { x: left, y: 770, width: 38, height: 38 });
  page.drawText("eFarm", { x: left + 48, y: 784, size: 20, font: bold, color: green });
  page.drawText(r.title.toUpperCase(), { x: right - bold.widthOfTextAtSize(r.title.toUpperCase(), 11), y: 796, size: 11, font: bold, color: ink });
  page.drawText(r.number, { x: right - mono.widthOfTextAtSize(r.number, 11), y: 780, size: 11, font: mono, color: grey });
  page.drawLine({ start: { x: left, y: 758 }, end: { x: right, y: 758 }, thickness: 1, color: rule });

  // Facts
  let y = 730;
  const fact = (label: string, value: string, font: PDFFont = regular) => {
    page.drawText(safe(label), { x: left, y, size: 9, font: regular, color: grey });
    const rows = wrap(value, font, 10.5, right - left - 130);
    rows.forEach((line, i) => page.drawText(line, { x: left + 130, y: y - i * 14, size: 10.5, font, color: ink }));
    y -= Math.max(1, rows.length) * 14 + 6;
  };
  fact("Issued", when(r.created_at));
  fact("Issued to", `${d.issuedTo.name} (${d.issuedTo.email})`);
  fact("Reference", d.reference, bold);
  fact("For", d.description);
  if (d.paidWith) fact("Paid with", d.paidWith);
  if (d.gatewayRef) fact("Payment reference", d.gatewayRef, mono);

  // Lines
  y -= 10;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: rule });
  y -= 22;
  for (const line of d.lines) {
    page.drawText(safe(line.label), { x: left, y, size: 11, font: regular, color: ink });
    const text = money(line.amount);
    page.drawText(text, { x: right - regular.widthOfTextAtSize(text, 11), y, size: 11, font: regular, color: ink });
    y -= 22;
  }
  page.drawLine({ start: { x: left, y: y + 8 }, end: { x: right, y: y + 8 }, thickness: 1, color: rule });
  y -= 16;
  page.drawText(safe(d.totalLabel), { x: left, y, size: 13, font: bold, color: ink });
  const total = money(d.total);
  page.drawText(total, { x: right - bold.widthOfTextAtSize(total, 15), y: y - 1, size: 15, font: bold, color: green });
  y -= 34;

  // Status when issued
  page.drawRectangle({ x: left, y: y - 8, width: 150, height: 26, color: rgb(0.93, 0.99, 0.96), borderColor: rgb(0.65, 0.9, 0.78), borderWidth: 1 });
  page.drawText(safe(d.statusAtIssue.toUpperCase()), { x: left + 12, y: y + 1, size: 10, font: bold, color: green });
  y -= 36;
  if (d.note) {
    for (const line of wrap(d.note, regular, 10, right - left)) {
      page.drawText(line, { x: left, y, size: 10, font: regular, color: grey });
      y -= 14;
    }
  }

  // Verification
  const url = verifyUrl(r.token);
  const qrSize = 140;
  const qrY = 70;
  drawQr(page, url, right - qrSize, qrY, qrSize);
  page.drawText("Verify this receipt", { x: left, y: qrY + qrSize - 14, size: 13, font: bold, color: ink });
  let vy = qrY + qrSize - 34;
  for (const line of wrap("Scan the QR code, or open the address below, to see that this receipt is real and what has happened to the money since. If the page does not show this receipt number and amount, do not trust this document.", regular, 10, right - left - qrSize - 24)) {
    page.drawText(line, { x: left, y: vy, size: 10, font: regular, color: grey });
    vy -= 14;
  }
  vy -= 6;
  for (const line of wrap(url, mono, 8.5, right - left - qrSize - 24)) {
    page.drawText(line, { x: left, y: vy, size: 8.5, font: mono, color: green });
    vy -= 12;
  }
  page.drawLine({ start: { x: left, y: 52 }, end: { x: right, y: 52 }, thickness: 1, color: rule });
  page.drawText("eFarm - animals and their records in Rwanda. This is an electronic receipt and needs no signature.", { x: left, y: 36, size: 8.5, font: regular, color: grey });

  return pdf.save();
};

export const receiptAttachment = async (r: ReceiptRow): Promise<{ filename: string; content: string }> => ({
  filename: `eFarm-${r.number}.pdf`,
  content: Buffer.from(await receiptPdf(r)).toString("base64"),
});
