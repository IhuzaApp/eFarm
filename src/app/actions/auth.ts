"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { forgotSchema, homeFor, landingFor, loginSchema, registerSchema, resetSchema, verifyEmailSchema, type FormState } from "@/lib/accounts";
import { authenticate, confirmEmailCode, discardNewAccount, registerAccount, requestPasswordReset, resetPassword, saveIdentityCheck, sendEmailCode } from "@/server/dal/accounts";
import { checkIdentityFiles, saveIdentityFiles, type IdentityKind, type IdentityUpload } from "@/server/dal/media";
import { notifyWelcome } from "@/server/notify";
import { createSession, destroySession } from "@/server/session";

const fieldErrorsOf = (issues: { path: PropertyKey[]; message: string }[]): Record<string, string> => {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
};

/** Everything that was typed except passwords, so the form can be filled in again after an error. */
const valuesOf = (formData: FormData): Record<string, string> =>
  Object.fromEntries([...formData.entries()].filter(([key, value]) => typeof value === "string" && !/password|confirm|^\$ACTION/.test(key))) as Record<string, string>;

const signInMessages = {
  invalid: "Incorrect email or password. After 5 wrong attempts, sign-in pauses for 15 minutes.",
  locked: "Incorrect email or password. After 5 wrong attempts, sign-in pauses for 15 minutes.",
  pending: "Your account is waiting for approval. We are checking your ID, selfie and veterinary certificate, and you can sign in once you are approved.",
  blocked: "This account can't sign in. Contact support if you think this is a mistake.",
  unverified: "Confirm your email first. We sent you a code.",
} as const;

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues), values: valuesOf(formData) };

  const result = await authenticate(parsed.data.email, parsed.data.password);
  if (!result.ok && result.reason === "unverified") {
    // The password was right but the email was never confirmed, so a fresh code is sent and the person can finish.
    await sendEmailCode(parsed.data.email).catch(() => undefined);
    redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
  }
  if (!result.ok) return { message: signInMessages[result.reason], values: valuesOf(formData) };

  await createSession(result.userId, result.role);
  const next = formData.get("next");
  redirect(landingFor(result.role, typeof next === "string" ? next : null));
}

export async function register(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({ ...Object.fromEntries(formData.entries()), terms: formData.get("terms") === "on", sellerTerms: formData.get("sellerTerms") === "on" });
  const needsIdentity = parsed.success ? parsed.data.role !== "buyer" : formData.get("role") === "seller" || formData.get("role") === "vet";
  const fileOf = (name: string): File | undefined => {
    const f = formData.get(name);
    return f instanceof File && f.size > 0 ? f : undefined;
  };

  // Sellers and veterinarians must send an ID or passport photo and a selfie, and vets also their certificate.
  const uploads: IdentityUpload[] = [];
  const fileErrors: Record<string, string> = {};
  if (needsIdentity) {
    const isVet = (parsed.success ? parsed.data.role : formData.get("role")) === "vet";
    const wanted: { field: string; kind: IdentityKind; message: string }[] = [
      { field: "idDocument", kind: "identity_document", message: "Add a photo of your ID or passport" },
      { field: "selfie", kind: "selfie", message: "Take a selfie so we can match it to your ID" },
      ...(isVet ? [{ field: "certificate", kind: "vet_certificate" as const, message: "Add your veterinary certificate or licence" }] : []),
    ];
    for (const w of wanted) {
      const file = fileOf(w.field);
      if (!file) fileErrors[w.field] = w.message;
      else uploads.push({ kind: w.kind, file });
    }
    if (uploads.length === wanted.length) {
      const problem = await checkIdentityFiles(uploads);
      if (problem) fileErrors[wanted.find((w) => w.kind === problem.kind)!.field] = problem.message;
    }
  }

  if (!parsed.success || Object.keys(fileErrors).length > 0) {
    return { fieldErrors: { ...(parsed.success ? {} : fieldErrorsOf(parsed.error.issues)), ...fileErrors }, values: valuesOf(formData) };
  }

  const result = await registerAccount(parsed.data);
  if (!result.ok) {
    return result.field ? { fieldErrors: { [result.field]: result.message }, values: valuesOf(formData) } : { message: result.message, values: valuesOf(formData) };
  }

  if (needsIdentity) {
    let saved = false;
    try {
      saved = await saveIdentityFiles(result.userId, uploads);
      if (saved) await saveIdentityCheck(result.userId, parsed.data.idType!, parsed.data.idNumber!);
    } catch {
      saved = false;
    }
    if (!saved) {
      // Nothing half-made is left behind, so the person can simply try again.
      await discardNewAccount(result.userId);
      return { message: "We could not save your documents. Your account was not created. Please try again.", values: valuesOf(formData) };
    }
  }

  // The account is not usable until the email is confirmed, so no session yet: a code is sent and the person enters it next.
  await sendEmailCode(parsed.data.email).catch((error) => console.error("Confirmation code could not be sent", error));
  redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
}

/** Checks the code from the email. A good code confirms the address and then finishes what registration started. */
export async function verifyEmail(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = verifyEmailSchema.safeParse({ email: formData.get("email"), code: formData.get("code") });
  if (!parsed.success) return { fieldErrors: { code: parsed.error.issues.find((i) => i.path[0] === "code")?.message ?? "Enter the 6-digit code from your email" } };

  const result = await confirmEmailCode(parsed.data.email, parsed.data.code);
  if (!result.ok) {
    return { fieldErrors: { code: result.reason === "wrong" ? "That code is not right. Check it and try again." : "That code has expired. Send a new one." } };
  }
  if (result.role === "admin") redirect("/login");
  notifyWelcome(result.userId, result.role);
  // A veterinarian waits for an admin to check the licence, ID and selfie, so no session yet.
  if (result.status !== "active") redirect("/register/submitted");
  await createSession(result.userId, result.role);
  redirect(result.role === "seller" ? "/register/submitted?role=seller" : homeFor[result.role]);
}

export async function resendEmailCode(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = verifyEmailSchema.shape.email.safeParse(formData.get("email"));
  if (parsed.success) await sendEmailCode(parsed.data).catch(() => undefined);
  return { ok: true, message: "If that address is waiting to be confirmed, we sent a new code." };
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/login");
}

/** Always answers the same way, so it cannot be used to find out who has an account. */
export async function forgotPassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues), values: valuesOf(formData) };

  // The work runs after the answer is sent, so a known email and an unknown one take the same time.
  const message = "If an account uses that email, we have sent a link to reset the password. It works for 1 hour.";
  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== "production") {
    // Development only, while no email service is connected: hand the link back so the next step can be tried.
    // In production this branch does not exist, because a link shown on screen would let anyone reset any account.
    const devLink = await requestPasswordReset(parsed.data.email).catch(() => undefined);
    return { ok: true, message, devLink };
  }
  after(() => requestPasswordReset(parsed.data.email).catch((error) => console.error("Password reset request failed", error)));
  return { ok: true, message };
}

export async function resetPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({ token: formData.get("token"), password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error.issues) };

  const done = await resetPassword(parsed.data.token, parsed.data.password);
  if (!done) return { message: "This link has expired or was already used. Ask for a new one." };
  redirect("/login?reset=1");
}
