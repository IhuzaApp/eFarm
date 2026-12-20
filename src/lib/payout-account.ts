import { z } from "zod";
import { mobileOf } from "@/lib/payments";

export const payoutMethods = ["mobile_money", "bank"] as const;
export type PayoutMethod = (typeof payoutMethods)[number];

const clean = (max: number) => z.string().trim().max(max);

export const payoutAccountSchema = z
  .object({
    method: z.enum(payoutMethods),
    accountName: clean(80).min(2, "Enter the name on the account"),
    /** Mobile money: an MTN (078, 079) or Airtel (072, 073) Rwanda number. */
    mobileNumber: clean(20).default(""),
    bankName: clean(80).default(""),
    bankCountry: clean(60).default(""),
    accountNumber: clean(40).default(""),
    swiftCode: clean(11).default(""),
    branch: clean(80).default(""),
    password: z.string().min(1, "Enter your password to confirm").max(128),
  })
  .superRefine((v, ctx) => {
    const need = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.method === "mobile_money") {
      if (!mobileOf(v.mobileNumber)) need("mobileNumber", "Enter an MTN (078, 079) or Airtel (072, 073) Rwanda number.");
      return;
    }
    if (v.bankName.length < 2) need("bankName", "Enter the name of the bank");
    if (v.bankCountry.length < 2) need("bankCountry", "Enter the country of the bank");
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{4,33}$/.test(v.accountNumber)) need("accountNumber", "Enter the account number (or IBAN), 5 to 34 characters");
    if (!/^[A-Za-z]{4}[A-Za-z]{2}[A-Za-z0-9]{2}([A-Za-z0-9]{3})?$/.test(v.swiftCode)) need("swiftCode", "Enter the SWIFT code: 8 or 11 letters and numbers, like BKIGRWRW");
  });

export type PayoutAccountInput = z.input<typeof payoutAccountSchema>;

/** What is saved. The account number is only ever shown in full to its owner and to admins. */
export interface PayoutAccount {
  method: PayoutMethod;
  accountName: string;
  mobileNetwork?: "mtn" | "airtel";
  mobileNumber?: string;
  bankName?: string;
  bankCountry?: string;
  accountNumber?: string;
  swiftCode?: string;
  branch?: string;
  updatedAt: string;
}

export type SavePayoutAccountResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** The last four characters, for lists and emails, so a whole number is never spread around. */
export const lastFour = (value: string | undefined): string => (value ? `••••${value.replace(/[^A-Za-z0-9]/g, "").slice(-4)}` : "");

/** One line describing where money goes, safe to show anywhere. */
export const describePayoutAccount = (a: Pick<PayoutAccount, "method" | "mobileNetwork" | "mobileNumber" | "bankName" | "accountNumber">): string =>
  a.method === "mobile_money" ? `${a.mobileNetwork === "airtel" ? "Airtel Money" : "MTN Mobile Money"} ${lastFour(a.mobileNumber)}` : `${a.bankName ?? "Bank"} ${lastFour(a.accountNumber)}`;
