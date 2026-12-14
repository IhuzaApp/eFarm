"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, Check, Lock, Trash2 } from "lucide-react";
import { Card } from "@/components/dashboard/ui";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().min(2, "Enter your full name"),
  email: z.string().min(1, "Email is required").email("Enter a valid email"),
  phone: z.string().regex(/^[+\d\s()-]{7,20}$/, "Enter a valid phone number").or(z.literal("")),
  city: z.string().min(2, "Enter your city or region"),
  businessName: z.string().optional(),
  bio: z.string().max(280, "Keep it under 280 characters").optional(),
});
type Values = z.infer<typeof schema>;

interface Props {
  role: "owner" | "seller";
  defaults: Values;
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const notificationOptions = {
  owner: ["Vaccination reminders", "Appointment reminders", "Order and request updates"],
  seller: ["New purchase or adoption requests", "Payment and payout updates", "Listing review decisions"],
};

const field = "w-full rounded-2xl border border-neutral-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

export default function SettingsForm({ role, defaults }: Props) {
  const { register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  const [avatar, setAvatar] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState("");
  const [saved, setSaved] = useState(false);
  const [prefs, setPrefs] = useState<string[]>(notificationOptions[role]);

  useEffect(() => () => { if (avatar) URL.revokeObjectURL(avatar); }, [avatar]);

  const onAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setAvatarError("Please choose an image file.");
    if (file.size > MAX_AVATAR_BYTES) return setAvatarError("Image must be under 2 MB.");
    setAvatarError("");
    setSaved(false);
    setAvatar(URL.createObjectURL(file));
  };

  // Demo only: persisting the profile will be handled by the backend API.
  const onSubmit = async () => setSaved(true);

  const initials = defaults.name.split(" ").map((p) => p[0]).join("").slice(0, 2);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate onChange={() => setSaved(false)}>
      <Card title="Profile">
        <div className="flex items-center gap-5">
          <div className="relative w-24 h-24 rounded-full bg-primary-600 text-white text-3xl font-bold flex items-center justify-center overflow-hidden shrink-0">
            {avatar ? <Image src={avatar} alt="Profile photo preview" fill unoptimized className="object-cover" /> : initials}
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer inline-flex items-center gap-2 rounded-full bg-primary-50 text-primary-700 px-4 py-2 text-sm font-semibold hover:bg-primary-100 transition-colors focus-within:ring-2 focus-within:ring-primary-500">
                <Camera className="w-4 h-4" /> Upload photo
                <input type="file" accept="image/*" onChange={onAvatar} className="sr-only" />
              </label>
              {avatar && (
                <button type="button" onClick={() => setAvatar(null)} className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-4 py-2 text-sm font-semibold hover:bg-neutral-50 transition-colors">
                  <Trash2 className="w-4 h-4" /> Remove
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-neutral-500">JPG or PNG, up to 2 MB.</p>
            {avatarError && <p role="alert" className="mt-1 text-sm text-rose-600">{avatarError}</p>}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-sm font-semibold mb-1.5">Full name</label>
            <input id="name" autoComplete="name" className={field} {...register("name")} />
            {errors.name && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.name.message}</p>}
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-semibold mb-1.5">Email</label>
            <input id="email" type="email" autoComplete="email" className={field} {...register("email")} />
            {errors.email && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.email.message}</p>}
          </div>
          <div>
            <label htmlFor="phone" className="block text-sm font-semibold mb-1.5">Phone</label>
            <input id="phone" type="tel" autoComplete="tel" className={field} {...register("phone")} />
            {errors.phone && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.phone.message}</p>}
          </div>
          <div>
            <label htmlFor="city" className="block text-sm font-semibold mb-1.5">City / region</label>
            <input id="city" autoComplete="address-level2" className={field} {...register("city")} />
            {errors.city && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.city.message}</p>}
          </div>
          {role === "seller" && (
            <>
              <div className="sm:col-span-2">
                <label htmlFor="businessName" className="block text-sm font-semibold mb-1.5">Business / kennel name</label>
                <input id="businessName" className={field} {...register("businessName")} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="bio" className="block text-sm font-semibold mb-1.5">About your business</label>
                <textarea id="bio" rows={3} className={field} {...register("bio")} />
                {errors.bio && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.bio.message}</p>}
              </div>
            </>
          )}
        </div>
      </Card>

      <Card title="Privacy">
        <div className="flex items-start gap-3 rounded-2xl bg-primary-50 p-4">
          <Lock className="w-5 h-5 text-primary-700 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Approximate location only</p>
            <p className="text-sm text-neutral-600">Public listings and profiles show your city or region, never your home address. This is always on to protect pets and owners.</p>
          </div>
        </div>
      </Card>

      <Card title="Notifications">
        <ul className="space-y-3">
          {notificationOptions[role].map((n) => {
            const on = prefs.includes(n);
            return (
              <li key={n} className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">{n}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={n}
                  onClick={() => { setSaved(false); setPrefs((p) => (on ? p.filter((x) => x !== n) : [...p, n])); }}
                  className={cn("w-12 h-7 rounded-full p-1 transition-colors", on ? "bg-primary-600" : "bg-neutral-300")}
                >
                  <span className={cn("block w-5 h-5 rounded-full bg-white transition-transform", on && "translate-x-5")} />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      {role === "seller" && (
        <Card title="Payouts">
          <p className="text-sm text-neutral-600">
            Connect a payout method through our payment provider. Bank and card details are entered with the provider and are never stored by PetConnect.
          </p>
          <button type="button" className="mt-4 rounded-full border border-neutral-200 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-50 transition-colors">
            Connect payout method
          </button>
        </Card>
      )}

      <div className="flex items-center gap-4">
        <button type="submit" disabled={isSubmitting || (!isDirty && !avatar)} className="rounded-full bg-primary-600 text-white px-8 py-3 font-semibold hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          Save changes
        </button>
        {saved && (
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary-700">
            <Check className="w-4 h-4" /> Saved (demo only, nothing is stored yet)
          </p>
        )}
      </div>
    </form>
  );
}
