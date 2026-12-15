import { z } from "zod";
import { sellerKinds } from "@/lib/accounts";
import { formatMoney } from "@/lib/utils";

/** What a signed-in owner fills in to become a seller. */
export const upgradeSellerSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business or seller name").max(80, "Keep it under 80 characters"),
  sellerKind: z.enum(sellerKinds, "Choose what kind of seller you are"),
  acceptTerms: z.literal(true, "You must accept the seller terms"),
});
export type UpgradeSellerValues = z.infer<typeof upgradeSellerSchema>;

export type UpgradeSellerResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Partial<Record<keyof UpgradeSellerValues, string>> };

/**
 * What a seller agrees to. The version is saved with the account, so a change to these terms can ask people to accept again.
 * The wording is a plain-language working draft for the product. Have it reviewed before launch.
 */
export const SELLER_TERMS_VERSION = "2026-12";

/** A worked example, so the fee is never a surprise. */
export const feeExample = (feePct: number) => {
  const sale = 100_000;
  const fee = Math.round(sale * feePct) / 100;
  return { sale, fee, youReceive: sale - fee };
};

/** How a sale turns into money in the seller's wallet. */
export const paymentSteps = (feePct: number): { title: string; text: string }[] => [
  { title: "The buyer pays", text: "The money is held safely by eFarm. It is not in your wallet yet, and you can't be paid before the animal is handed over." },
  { title: "You hand over the animal", text: "When the buyer receives the animal, they give you a 6-digit confirmation code (PIN) that eFarm showed only to them." },
  { title: "You enter the code", text: "Open the order and enter the code. As soon as it is correct, the payment is released." },
  { title: "The money lands in your wallet", text: `You receive the sale amount minus our ${feePct}% fee. From your wallet you can ask to be paid out.` },
];

export const sellerTerms = (feePct: number): { title: string; points: string[] }[] => {
  const example = feeExample(feePct);
  return [
  {
    title: "Fees",
    points: [
      `eFarm keeps ${feePct}% of each completed sale. The fee is taken when the payment is released, so there is no charge for listing or for sales that do not complete.`,
      `Example: a sale of ${formatMoney(example.sale)} pays you ${formatMoney(example.youReceive)} and the fee is ${formatMoney(example.fee)}.`,
      "If a payment is refunded to the buyer, no fee is charged on it.",
      `The ${feePct}% includes what the payment gateway charges eFarm to collect the money, so you pay nothing extra for that. Buyers pay eFarm their own separate service fee, which does not come from you.`,
      `A buyer can pay part of the price as a deposit, or all of it, through eFarm. The fee is taken on the amount paid through eFarm, and the buyer pays you any balance in person.`,
      `Each payout to your mobile money has a small fee: it is what the payment gateway charges to send the money, and it depends on the network (MTN or Airtel). You always see the fee and what you will receive before you confirm.`,
    ],
  },
  {
    title: "Payments and your wallet",
    points: [
      "Take payment only through eFarm. Asking a buyer to pay outside the platform is not allowed.",
      "You are paid only after you enter the buyer's confirmation code. If the code is entered wrongly three times, the order is locked and the eFarm support team decides it.",
      "Your wallet shows what you can be paid out, what is still held, and what you have earned. Ask for a payout from your wallet: after the eFarm support team approves it, the money is sent to your MTN Mobile Money number.",
    ],
  },
  {
    title: "Your listings and animals",
    points: [
      "Everything you say about an animal must be true: breed, age, health, vaccinations and photos. The eFarm support team checks new sellers and listings, and can remove anything misleading.",
      "Each animal gets a permanent ID. Health records and certificates you upload may be checked by a veterinarian or the eFarm support team.",
      "Animals must be healthy enough to sell and handled with care. Illegal, stolen or protected animals are not allowed.",
    ],
  },
  {
    title: "Verification and your account",
    points: [
      "Your seller profile starts as pending. Upload your documents in Settings so the eFarm support team can verify it.",
      "Your business name and kind are locked once you are verified, because buyers rely on them.",
      "We may suspend a seller who breaks these terms, and money tied to a dispute can be held until it is settled.",
    ],
  },
  {
    title: "Your buyer account",
    points: ["Becoming a seller does not close your buyer side. You can still buy animals, keep your own pets and book vets with the same account."],
  },
  ];
};
