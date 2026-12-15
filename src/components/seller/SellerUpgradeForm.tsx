"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { upgradeToSellerAction } from "@/app/actions/seller";
import { sellerKinds } from "@/lib/accounts";
import { upgradeSellerSchema, type UpgradeSellerValues } from "@/lib/seller-terms";

const kindLabels: Record<(typeof sellerKinds)[number], string> = { individual: "Individual", breeder: "Breeder", farm: "Farm or hatchery", rescue: "Shelter or rescue" };
const field = "w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500";

/** The owner reads the fee and terms above, then accepts them here. Accepting is what upgrades the account. */
export default function SellerUpgradeForm({ feePct }: { feePct: number }) {
  const router = useRouter();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<UpgradeSellerValues>({
    resolver: zodResolver(upgradeSellerSchema),
    defaultValues: { businessName: "", sellerKind: undefined, acceptTerms: undefined },
  });
  const [formError, setFormError] = useState("");

  const onSubmit = async (values: UpgradeSellerValues) => {
    setFormError("");
    const result = await upgradeToSellerAction(values);
    if (!result.ok) {
      for (const [name, message] of Object.entries(result.fieldErrors ?? {})) setError(name as keyof UpgradeSellerValues, { message });
      setFormError(result.message);
      return;
    }
    router.push("/seller/dashboard");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-3xl bg-white p-5 shadow-soft sm:p-6">
      <h2 className="text-lg font-bold">Become a seller</h2>
      <p className="text-sm text-neutral-600">Your account keeps everything it has today. You can still buy, keep your own pets and book vets, and you get a seller dashboard and wallet on top.</p>
      {formError && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{formError}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="businessName" className="mb-1.5 block text-sm font-semibold">Business or seller name</label>
          <input id="businessName" className={field} {...register("businessName")} />
          {errors.businessName && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.businessName.message}</p>}
        </div>
        <div>
          <label htmlFor="sellerKind" className="mb-1.5 block text-sm font-semibold">What kind of seller are you?</label>
          <select id="sellerKind" defaultValue="" className={field} {...register("sellerKind")}>
            <option value="" disabled>Choose one</option>
            {sellerKinds.map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
          </select>
          {errors.sellerKind && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.sellerKind.message}</p>}
        </div>
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary-600" {...register("acceptTerms")} />
          <span>I have read the fees and the seller terms above. I understand eFarm keeps {feePct}% of each sale, and that I am paid into my wallet only after I enter the buyer&apos;s confirmation code.</span>
        </label>
        {errors.acceptTerms && <p role="alert" className="mt-1 text-sm text-rose-600">{errors.acceptTerms.message}</p>}
      </div>

      <button type="submit" disabled={isSubmitting} className="rounded-full bg-primary-600 px-8 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
        {isSubmitting ? "Upgrading…" : "Accept and become a seller"}
      </button>
    </form>
  );
}
