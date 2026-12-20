"use client";

import { useActionState, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { register } from "@/app/actions/auth";
import DocumentCapture from "@/components/auth/DocumentCapture";
import PasswordInput from "@/components/auth/PasswordInput";
import SelfieCapture from "@/components/auth/SelfieCapture";
import { Field, inputClass, primaryButton } from "@/components/layout/AuthCard";
import SellerTerms from "@/components/seller/SellerTerms";
import CountrySelect from "@/components/ui/CountrySelect";
import PhoneInput from "@/components/ui/PhoneInput";
import { sellerKinds, type FormState } from "@/lib/accounts";
import { cn } from "@/lib/utils";

const kindLabels: Record<(typeof sellerKinds)[number], string> = { individual: "Individual", breeder: "Breeder", farm: "Farm or hatchery", rescue: "Shelter or rescue" };

type StepId = "you" | "work" | "documents" | "selfie" | "password";
type Role = "buyer" | "seller" | "vet";

/** A buyer has two short steps. Sellers and vets also say who they are, with an ID, a selfie and (vets) their certificate. */
const stepsFor = (role: Role): StepId[] => (role === "buyer" ? ["you", "password"] : ["you", "work", "documents", "selfie", "password"]);

const stepTitle = (step: StepId, role: Role): { title: string; text: string } => {
  switch (step) {
    case "you": return { title: "About you", text: "Tell us who you are and how to reach you." };
    case "work": return role === "vet" ? { title: "Your practice", text: "Where you work and your veterinary licence." } : { title: "Your business", text: "What you sell, and the fees you agree to." };
    case "documents": return { title: "Prove who you are", text: role === "vet" ? "Your ID or passport and your veterinary certificate. We check them before you can sign in." : "Your ID or passport. We check it before your listings go live." };
    case "selfie": return { title: "Take a selfie", text: "So we can match your face to your ID." };
    case "password": return { title: "Secure your account", text: "Choose a password to finish." };
  }
};

/** Which step each field is on, so an error from the server takes the person back to it. */
const stepOfField: Record<string, StepId> = {
  role: "you", fullName: "you", email: "you", phone: "you", country: "you", city: "you", district: "you",
  businessName: "work", sellerKind: "work", sellerTerms: "work", clinic: "work", licence: "work",
  idType: "documents", idNumber: "documents", idDocument: "documents", certificate: "documents",
  selfie: "selfie",
  password: "password", confirm: "password", terms: "password",
};

const required: Record<StepId, (role: Role) => string[]> = {
  you: () => ["fullName", "email", "phone", "country", "city"],
  work: (role) => (role === "seller" ? ["businessName", "sellerKind", "sellerTerms"] : ["clinic", "licence"]),
  documents: () => ["idType", "idNumber"],
  selfie: () => [],
  password: () => ["password", "confirm", "terms"],
};

const labels: Record<string, string> = {
  fullName: "Enter your full name", email: "Enter your email", phone: "Enter your phone number", country: "Choose your country", city: "Enter your city",
  businessName: "Enter your business or seller name", sellerKind: "Choose what kind of seller you are", sellerTerms: "You must accept the seller terms to sell",
  clinic: "Enter your clinic", licence: "Enter your veterinary licence number", idType: "Choose ID card or passport", idNumber: "Enter the number on your ID or passport",
  password: "Choose a password", confirm: "Repeat your password", terms: "You must accept the terms",
};

export default function RegisterForm({ initialRole, sellerFeePct }: { initialRole?: "vet" | "seller"; sellerFeePct?: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(register, {});
  const form = useRef<HTMLFormElement>(null);
  const [role, setRole] = useState<Role>((state.values?.role as Role | undefined) ?? initialRole ?? "buyer");
  const [phone, setPhone] = useState(state.values?.phone ?? "");
  const [sellerKind, setSellerKind] = useState(state.values?.sellerKind ?? "");
  const [idType, setIdType] = useState(state.values?.idType ?? "");
  const [step, setStep] = useState(0);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [certificate, setCertificate] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  // Passwords are kept here because React clears a form after a submitted action.
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const v = state.values;

  const steps = stepsFor(role);
  const current = steps[Math.min(step, steps.length - 1)];
  const last = step >= steps.length - 1;
  const err = { ...state.fieldErrors, ...clientErrors };

  // An answer from the server that names a field takes the person to the step that holds it.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    const first = Object.keys(state.fieldErrors ?? {}).map((k) => steps.indexOf(stepOfField[k])).filter((i) => i >= 0).sort((a, b) => a - b)[0];
    if (first !== undefined) setStep(first);
    setClientErrors({});
  }

  const goTo = (n: number) => {
    setStep(n);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };

  const checkStep = (): boolean => {
    const data = new FormData(form.current ?? undefined);
    const problems: Record<string, string> = {};
    for (const name of required[current](role)) {
      const value = data.get(name);
      const missing = name === "sellerTerms" || name === "terms" ? value !== "on" : typeof value !== "string" || value.trim() === "";
      if (missing) problems[name] = labels[name];
    }
    if (current === "you" && !problems.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(data.get("email")).trim())) problems.email = "Enter a valid email, like name@example.com";
    if (current === "documents") {
      if (!idFile) problems.idDocument = "Add a photo of your ID or passport";
      if (role === "vet" && !certificate) problems.certificate = "Add your veterinary certificate or licence";
    }
    if (current === "selfie" && !selfie) problems.selfie = "Take your selfie to continue";
    if (current === "password" && data.get("password") !== data.get("confirm")) problems.confirm = "Passwords don't match";
    setClientErrors(problems);
    return Object.keys(problems).length === 0;
  };

  const next = () => {
    if (checkStep()) goTo(step + 1);
  };

  const submit = (data: FormData) => {
    if (idFile) data.set("idDocument", idFile);
    if (certificate) data.set("certificate", certificate);
    if (selfie) data.set("selfie", selfie);
    action(data);
  };

  const info = stepTitle(current, role);
  // On wide screens each step is a two-column grid. Full-width items use `lg:col-span-2`.
  const show = (id: StepId) => (current === id ? "space-y-4 lg:grid lg:grid-cols-2 lg:gap-x-5 lg:gap-y-4 lg:space-y-0" : "hidden");

  return (
    <form
      ref={form}
      action={submit}
      onSubmit={(e) => {
        // Pressing Enter on an early step moves on instead of sending the form.
        if (!last) {
          e.preventDefault();
          next();
        }
      }}
      className="space-y-5"
      noValidate
    >
      {steps.length > 1 && (
        <div>
          <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((s, i) => <span key={s} className={cn("h-1.5 flex-1 rounded-full transition-colors", i <= step ? "bg-primary-600" : "bg-neutral-200")} />)}
          </div>
          <p className="mt-3 text-center text-xs font-semibold uppercase tracking-wide text-neutral-500">Step {step + 1} of {steps.length}</p>
        </div>
      )}

      {state.message && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.message}</p>}

      {steps.length > 1 && (
        <div className="text-center">
          <h2 className="text-xl font-bold">{info.title}</h2>
          <p className="mt-1 text-sm text-neutral-600">{info.text}</p>
        </div>
      )}

      <div className={show("you")}>
        <Field id="role" label="I want to" error={err.role} className="lg:col-span-2">
          <select id="role" name="role" value={role} onChange={(e) => { setRole(e.target.value as Role); setStep(0); }} className={inputClass}>
            <option value="buyer">Buy or adopt animals and keep their records</option>
            <option value="seller">Sell or rehome animals</option>
            <option value="vet">Offer vet visits and update animal records as a veterinarian</option>
          </select>
        </Field>
        <Field id="fullName" label="Full name" error={err.fullName}>
          <input id="fullName" name="fullName" autoComplete="name" required defaultValue={v?.fullName} className={inputClass} />
        </Field>
        <Field id="email" label="Email" error={err.email}>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={v?.email} className={inputClass} />
        </Field>
        <Field id="phone" label="Phone number" error={err.phone}>
          <input type="hidden" name="phone" value={phone} />
          <PhoneInput id="phone" value={phone} onChange={setPhone} countryName={v?.country ?? "Rwanda"} invalid={!!err.phone} />
        </Field>
        <Field id="country" label="Country" error={err.country}>
          <CountrySelect id="country" name="country" autoComplete="country-name" required defaultValue={v?.country ?? "Rwanda"} saved={v?.country} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2 lg:contents">
          <Field id="city" label="City" error={err.city}>
            <input id="city" name="city" autoComplete="address-level2" required defaultValue={v?.city} className={inputClass} />
          </Field>
          <Field id="district" label="District (optional)" error={err.district}>
            <input id="district" name="district" defaultValue={v?.district} className={inputClass} />
          </Field>
        </div>
      </div>

      {role === "seller" && (
        <div className={show("work")}>
          <Field id="businessName" label="Business or seller name" error={err.businessName}>
            <input id="businessName" name="businessName" required defaultValue={v?.businessName} className={inputClass} />
          </Field>
          <Field id="sellerKind" label="What kind of seller are you?" error={err.sellerKind}>
            <select id="sellerKind" name="sellerKind" value={sellerKind} onChange={(e) => setSellerKind(e.target.value)} required className={inputClass}>
              <option value="" disabled>Choose one</option>
              {sellerKinds.map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
            </select>
          </Field>
          <div className="lg:col-span-2"><SellerTerms compact feePct={sellerFeePct} /></div>
          <div className="lg:col-span-2">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="sellerTerms" defaultChecked={v?.sellerTerms === "on"} className="mt-0.5 w-4 h-4 shrink-0 accent-primary-600" />
              <span>I have read the fees and seller terms. I understand I am paid into my wallet after I enter the buyer&apos;s confirmation code.</span>
            </label>
            {err.sellerTerms && <p role="alert" className="mt-1 text-sm text-rose-600">{err.sellerTerms}</p>}
          </div>
        </div>
      )}
      {role === "vet" && (
        <div className={show("work")}>
          <Field id="clinic" label="Clinic or practice" error={err.clinic}>
            <input id="clinic" name="clinic" required defaultValue={v?.clinic} className={inputClass} />
          </Field>
          <Field id="licence" label="Veterinary licence number" error={err.licence}>
            <input id="licence" name="licence" required defaultValue={v?.licence} className={inputClass} />
          </Field>
        </div>
      )}

      {role !== "buyer" && (
        <>
          <div className={show("documents")}>
            <Field id="idType" label="Which ID will you use?" error={err.idType}>
              <select id="idType" name="idType" value={idType} onChange={(e) => setIdType(e.target.value)} required className={inputClass}>
                <option value="" disabled>Choose one</option>
                <option value="national_id">National ID card</option>
                <option value="passport">Passport</option>
              </select>
            </Field>
            <Field id="idNumber" label="ID or passport number" error={err.idNumber}>
              <input id="idNumber" name="idNumber" autoComplete="off" required defaultValue={v?.idNumber} className={inputClass} />
            </Field>
            <DocumentCapture id="idDocument" label="Photo of your ID or passport" hint="Lay it flat in good light so every word and your photo can be read." file={idFile} onChange={setIdFile} error={err.idDocument} />
            {role === "vet" && (
              <DocumentCapture id="certificate" label="Veterinary certificate or licence" hint="A photo or a PDF of your veterinary degree, certificate or licence." allowPdf file={certificate} onChange={setCertificate} error={err.certificate} />
            )}
          </div>

          <div className={cn(current !== "selfie" && "hidden")}>
            {/* The camera is only open while this step is on screen. */}
            {current === "selfie" && <SelfieCapture file={selfie} onChange={setSelfie} error={err.selfie} />}
          </div>
        </>
      )}

      <div className={show("password")}>
        <Field id="password" label="Password" error={err.password}>
          <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="mt-1 px-1 text-xs text-neutral-500">At least 10 characters, with a letter and a number.</p>
        </Field>
        <Field id="confirm" label="Confirm password" error={err.confirm}>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <div className="lg:col-span-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="terms" defaultChecked={v?.terms === "on"} className="mt-0.5 w-4 h-4 shrink-0 accent-primary-600" />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>
          {err.terms && <p role="alert" className="mt-1 text-sm text-rose-600">{err.terms}</p>}
        </div>
        {role !== "buyer" && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2">{role === "vet" ? "After you send this, our team checks your ID, selfie and certificate. You can sign in once you are approved." : "You can sign in straight away. Your listings go live after our team has checked your ID and selfie."}</p>}
      </div>

      <div className="flex gap-3 pt-1">
        {step > 0 && (
          <button type="button" onClick={() => goTo(step - 1)} disabled={pending} aria-label="Previous step" className="flex h-[3.1rem] w-[3.1rem] shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white shadow-sm hover:bg-neutral-50 disabled:opacity-60">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </button>
        )}
        {last ? (
          <button key="send" type="submit" disabled={pending} className={primaryButton}>{pending ? (role === "buyer" ? "Creating your account…" : "Sending for review…") : role === "buyer" ? "Create account" : "Send for review"}</button>
        ) : (
          <button key="next" type="button" onClick={next} className={`${primaryButton} inline-flex items-center justify-center gap-2`}>Continue <ArrowRight className="h-4 w-4" aria-hidden /></button>
        )}
      </div>
    </form>
  );
}
