"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerAnimalAction } from "@/app/actions/registry";
import { animalCategories } from "@/data/categories";
import { genders, identifierKinds, registerAnimalSchema, type RegisterAnimalValues } from "@/lib/animal-form";
import { PHOTO_MAX_BYTES } from "@/lib/media";

interface Props {
  /** Only sellers can offer an animal for sale. */
  canSell: boolean;
  /** A seller registering their own pet through the owner side. */
  isSeller?: boolean;
  /** Where to go after the animal is registered. `{id}` becomes the new animal's ID. */
  next: string;
}

const MAX_PHOTOS = 3;
const field = "w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60";
const genderLabels = { male: "Male", female: "Female", unknown: "Not sure" } as const;

function Field({ id, label, error, hint, children, wide }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-sm text-rose-600">{error}</p>}
    </div>
  );
}

/** Registers an animal, then uploads its photos. The server decides the owner, the sale status and the checks. */
export default function RegisterAnimalForm({ canSell, isSeller = false, next }: Props) {
  const router = useRouter();
  const { register, handleSubmit, setError, control, formState: { errors, isSubmitting } } = useForm<RegisterAnimalValues>({
    resolver: zodResolver(registerAnimalSchema),
    defaultValues: { name: "", category: "", breed: "", gender: "unknown", dateOfBirth: "", quantity: 1, identifierKind: "", forSale: false, askingPrice: "", note: "" },
  });
  const selectedCategory = useWatch({ control, name: "category" });
  const forSale = useWatch({ control, name: "forSale" });
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState<{ id: string; failed: number } | undefined>();

  const category = animalCategories.find((c) => c.id === selectedCategory);
  // A breed is needed whenever the kind of animal has breeds to choose from.
  const breedRequired = !category || category.breeds.length > 0;

  const onPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    setPhotoError("");
    if (files.length > MAX_PHOTOS) return setPhotoError(`Choose up to ${MAX_PHOTOS} photos.`);
    if (files.some((f) => f.size > PHOTO_MAX_BYTES)) return setPhotoError("Each photo must be 5 MB or smaller.");
    if (files.some((f) => !["image/jpeg", "image/png", "image/webp"].includes(f.type))) return setPhotoError("Use JPG, PNG or WebP photos.");
    setPhotos(files);
  };

  const onSubmit = async (values: RegisterAnimalValues) => {
    setFormError("");
    if (breedRequired && !values.breed.trim()) {
      setError("breed", { message: `Enter the breed${category?.breeds[0] ? `, for example ${category.breeds[0]}` : ""}` });
      return;
    }
    const result = await registerAnimalAction(values, canSell ? "seller" : "personal");
    if (!result.ok) {
      for (const [name, message] of Object.entries(result.fieldErrors ?? {})) setError(name as keyof RegisterAnimalValues, { message });
      setFormError(result.message);
      return;
    }
    let failed = 0;
    for (const file of photos) {
      const body = new FormData();
      body.set("kind", "animal_photo");
      body.set("target", result.id);
      body.set("file", file);
      try {
        const res = await fetch("/media", { method: "POST", body });
        if (!res.ok) failed += 1;
      } catch {
        failed += 1;
      }
    }
    if (failed > 0) return setCreated({ id: result.id, failed });
    router.push(next.replace("{id}", result.id));
    router.refresh();
  };

  if (created) {
    const href = next.replace("{id}", created.id);
    return (
      <div role="status" className="rounded-3xl bg-white p-6 shadow-soft">
        <p className="font-bold">{created.id} is registered.</p>
        <p className="mt-1 text-sm text-neutral-600">{created.failed === 1 ? "One photo" : `${created.failed} photos`} could not be uploaded. You can add them again from the animal&apos;s page.</p>
        <Link href={href} className="mt-4 inline-block rounded-full bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">Open the animal</Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
      {formError && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{formError}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Name" error={errors.name?.message} hint="For a flock or batch, a name such as “Layers batch 1”.">
          <input id="name" className={field} {...register("name")} />
        </Field>
        <Field id="category" label="Kind of animal" error={errors.category?.message}>
          <select id="category" className={field} {...register("category")}>
            <option value="">Choose one</option>
            {animalCategories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
          </select>
        </Field>
        <Field id="breed" label={breedRequired ? "Breed" : "Breed (optional)"} error={errors.breed?.message} hint={breedRequired ? "Pick one from the list or type it in." : undefined}>
          <input id="breed" list="breed-options" required={breedRequired} aria-required={breedRequired} className={field} {...register("breed")} />
          <datalist id="breed-options">{category?.breeds.map((b) => <option key={b} value={b} />)}</datalist>
        </Field>
        <Field id="gender" label="Sex" error={errors.gender?.message}>
          <select id="gender" className={field} {...register("gender")}>
            {genders.map((g) => <option key={g} value={g}>{genderLabels[g]}</option>)}
          </select>
        </Field>
        <Field id="dateOfBirth" label="Date of birth (optional)" error={errors.dateOfBirth?.message}>
          <input id="dateOfBirth" type="date" className={field} {...register("dateOfBirth")} />
        </Field>
        <Field id="quantity" label="How many?" error={errors.quantity?.message} hint="More than 1 registers a group or batch under one ID.">
          <input id="quantity" type="number" min={1} max={10000} inputMode="numeric" className={field} {...register("quantity", { valueAsNumber: true })} />
        </Field>
        <Field id="identifierKind" label="ID tag (optional)" error={errors.identifierKind?.message} hint="eFarm issues a unique number for the tag you choose. You can't type one in, so no two animals share a number.">
          <select id="identifierKind" className={field} {...register("identifierKind")}>
            <option value="">No tag</option>
            {identifierKinds.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </Field>
        <Field id="note" label="Note for the reviewer (optional)" error={errors.note?.message} wide>
          <input id="note" className={field} {...register("note")} />
        </Field>
        <Field id="photos" label="Photos (optional)" error={photoError} hint={`Up to ${MAX_PHOTOS} photos, JPG, PNG or WebP, 5 MB each. Without a photo the animal's emoji is shown.`} wide>
          <input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onPhotos} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-200 file:px-3 file:py-2 file:text-sm file:font-medium" />
        </Field>
      </div>

      {canSell ? (
        <div className="space-y-3 rounded-2xl bg-primary-50 p-4 text-sm">
          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary-600" {...register("forSale")} />
            <span><span className="font-semibold">Offer this animal for sale</span><br /><span className="text-neutral-600">The eFarm support team verifies it first, then it appears in Explore for buyers. Leave this off to keep it as a private record that needs no check.</span></span>
          </label>
          {forSale && (
            <Field id="askingPrice" label="Price for one animal (RWF)" error={errors.askingPrice?.message} hint="Buyers pay a deposit first and the rest when they collect the animal.">
              <input id="askingPrice" inputMode="numeric" autoComplete="off" className={field} {...register("askingPrice")} />
            </Field>
          )}
        </div>
      ) : isSeller ? (
        <p className="rounded-2xl bg-neutral-50 p-4 text-sm text-neutral-600">
          This is your own animal, kept as a personal record and not for sale. To register an animal to sell, <Link href="/seller/animals/add" className="font-semibold text-primary-700 hover:underline">add it under your seller profile</Link>.
        </p>
      ) : (
        <p className="rounded-2xl bg-neutral-50 p-4 text-sm text-neutral-600">
          Animals you register here are kept as your own records and are not for sale. To sell animals, <Link href="/sell" className="font-semibold text-primary-700 hover:underline">become a seller</Link>.
        </p>
      )}

      <p className="text-xs text-neutral-500">Only animals offered for sale are checked by the eFarm support team. Every animal gets a permanent ID that vets can use to find it.</p>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={isSubmitting} className="rounded-full bg-primary-600 px-8 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
          {isSubmitting ? "Registering…" : "Register animal"}
        </button>
        <Link href={next.startsWith("/seller") ? "/seller/animals" : "/dashboard/my-animals"} className="rounded-full border border-neutral-200 px-6 py-3 font-semibold hover:bg-neutral-50">Cancel</Link>
      </div>
    </form>
  );
}
