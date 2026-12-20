import { z } from "zod";
import { countryByName } from "@/lib/countries";
import { phoneSchema } from "@/lib/phone";

export type AccountRole = "buyer" | "seller" | "vet" | "admin";

/** The board each role lands on after signing in. */
export const homeFor: Record<AccountRole, string> = {
  buyer: "/dashboard",
  seller: "/seller/dashboard",
  vet: "/vet",
  admin: "/admin",
};

const areaOf: Record<AccountRole, string> = { buyer: "/dashboard", seller: "/seller", vet: "/vet", admin: "/admin" };
const protectedAreas = Object.values(areaOf);

const inArea = (path: string, area: string) => path === area || path.startsWith(`${area}/`) || path.startsWith(`${area}?`);

/** Where to send someone after sign-in. Only paths on this site, and never into another role's area. */
export const landingFor = (role: AccountRole, next: string | null | undefined): string => {
  const path = typeof next === "string" ? next : "";
  const onThisSite = path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");
  if (!onThisSite) return homeFor[role];
  const area = protectedAreas.find((a) => inArea(path, a));
  return area && area !== areaOf[role] ? homeFor[role] : path;
};

/* ---------- Validation, shared by the forms and the server ---------- */

const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `Enter ${label}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} is too long`);

export const passwordRules = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use 128 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Enter your email").email("Enter a valid email"),
  password: z.string().min(1, "Enter your password").max(128),
});

export const sellerKinds = ["individual", "breeder", "farm", "rescue"] as const;

export const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Enter your email").email("Enter a valid email").max(120),
});

export const verifyEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
});

export const resetSchema = z
  .object({ token: z.string().min(20).max(100), password: passwordRules, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

export const registerSchema = z
  .object({
    role: z.enum(["buyer", "seller", "vet"]),
    fullName: text("your full name", 2, 80),
    email: z.string().trim().toLowerCase().min(1, "Enter your email").email("Enter a valid email").max(120),
    phone: phoneSchema,
    country: text("your country", 2, 60).refine((v) => !!countryByName(v), "Choose your country from the list"),
    city: text("your city", 2, 60),
    district: z.string().trim().max(60).optional(),
    password: passwordRules,
    confirm: z.string(),
    terms: z.literal(true, "You must accept the terms"),
    // Sellers read the fees and seller terms before the account is made.
    sellerTerms: z.boolean().optional(),
    // Sellers
    businessName: z.string().trim().max(80).optional(),
    sellerKind: z.enum(sellerKinds).optional(),
    // Veterinarians
    clinic: z.string().trim().max(100).optional(),
    licence: z.string().trim().max(40).optional(),
    // Sellers and veterinarians prove who they are with an ID or passport.
    idType: z.enum(["national_id", "passport"]).optional(),
    idNumber: z.string().trim().max(40).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.password !== d.confirm) ctx.addIssue({ code: "custom", path: ["confirm"], message: "Passwords don't match" });
    if (d.role === "seller" || d.role === "vet") {
      if (!d.idType) ctx.addIssue({ code: "custom", path: ["idType"], message: "Choose ID card or passport" });
      if (!d.idNumber || d.idNumber.length < 4) ctx.addIssue({ code: "custom", path: ["idNumber"], message: "Enter the number on your ID or passport" });
    }
    if (d.role === "seller") {
      if (!d.businessName || d.businessName.length < 2) ctx.addIssue({ code: "custom", path: ["businessName"], message: "Enter your business or seller name" });
      if (!d.sellerKind) ctx.addIssue({ code: "custom", path: ["sellerKind"], message: "Choose what kind of seller you are" });
      if (d.sellerTerms !== true) ctx.addIssue({ code: "custom", path: ["sellerTerms"], message: "You must accept the seller terms to sell" });
    }
    if (d.role === "vet") {
      if (!d.clinic || d.clinic.length < 2) ctx.addIssue({ code: "custom", path: ["clinic"], message: "Enter your clinic" });
      if (!d.licence || d.licence.length < 4) ctx.addIssue({ code: "custom", path: ["licence"], message: "Enter your veterinary licence number" });
    }
  });

export type RegisterValues = z.infer<typeof registerSchema>;

/** What a form action returns when it did not redirect. */
export interface FormState {
  message?: string;
  /** True when the form did what it was for and is only showing a confirmation. */
  ok?: boolean;
  /** Development only: the reset link, shown while no email service is connected. Never set in production. */
  devLink?: string;
  fieldErrors?: Record<string, string>;
  /** What was typed, so the form can be filled in again. Never includes passwords. */
  values?: Record<string, string>;
}
