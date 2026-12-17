import "server-only";
import { registerAnimalSchema, salePriceSchema, type RegisterAnimalResult } from "@/lib/animal-form";
import { asBackend, HasuraError } from "@/server/hasura";
import { generateIdentifier } from "@/server/identifiers";
import type { Session } from "@/server/session";

const MAX_ANIMALS_PER_OWNER = 200;
const MAX_ID_ATTEMPTS = 5;

export type RegisterMode = "personal" | "seller";

/**
 * Registers an animal for the signed-in person.
 * - `personal`: the person's own pet or animal. Allowed for buyers and sellers (a seller is a buyer too). Never for sale.
 * - `seller`: an animal kept under the seller profile. Only sellers, and only these can be offered for sale.
 * A registration for sale starts as pending, so an admin looks at it (and its photos) and then it goes live in the marketplace. Animals that are not for sale need no check.
 * If an ID tag is wanted, the number is generated here. The database guarantees no two animals share one.
 */
export const registerAnimal = async (session: Session | null, raw: unknown, mode: RegisterMode): Promise<RegisterAnimalResult> => {
  if (!session || (session.role !== "buyer" && session.role !== "seller")) return { ok: false, message: "Sign in with an owner or seller account to register an animal." };
  const sellerId = mode === "seller" && session.role === "seller" ? session.sellerId : undefined;
  if (mode === "seller" && !sellerId) return { ok: false, message: "Only sellers can register animals under a seller profile." };

  const parsed = registerAnimalSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  if (v.dateOfBirth && v.dateOfBirth > new Date().toISOString().slice(0, 10)) {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors: { dateOfBirth: "The date of birth can't be in the future" } };
  }

  const owner = sellerId ? { owner_seller_id: { _eq: sellerId } } : { owner_user_id: { _eq: session.userId } };
  const lookup = await asBackend<{
    animal_categories: { id: string; breeds: string[] | string | null }[];
    animals_aggregate: { aggregate: { count: number } };
    users_by_pk: { city: string | null; district: string | null } | null;
  }>(
    `query($slug: String!, $owner: animals_bool_exp!, $user: uuid!) {
      animal_categories(where: { slug: { _eq: $slug }, enabled: { _eq: true } }, limit: 1) { id breeds }
      animals_aggregate(where: $owner) { aggregate { count } }
      users_by_pk(id: $user) { city district }
    }`,
    { slug: v.category, owner, user: session.userId },
  );

  const category = lookup.animal_categories[0];
  if (!category) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { category: "Choose a kind of animal from the list" } };
  // Hasura can return a Postgres text[] as a list or as "{a,b}".
  const hasBreeds = Array.isArray(category.breeds) ? category.breeds.length > 0 : (category.breeds ?? "").replace(/[{}]/g, "").length > 0;
  if (hasBreeds && !v.breed) return { ok: false, message: "Check the highlighted fields.", fieldErrors: { breed: "Enter the breed" } };
  if (lookup.animals_aggregate.aggregate.count >= MAX_ANIMALS_PER_OWNER) return { ok: false, message: `You can register up to ${MAX_ANIMALS_PER_OWNER} animals or groups.` };

  const status = sellerId && v.forSale ? "for_sale" : "not_for_sale";
  // Only animals that will be sold are checked by eFarm.
  const verification = status === "for_sale" ? "pending" : "not_required";
  const group = v.quantity > 1;
  const record = {
    data: [{
      record_type: "registered",
      summary: `Registered by ${sellerId ? "seller" : "owner"}${v.note ? `. Note: ${v.note}` : ""}`,
      source: sellerId ? "seller" : "owner",
      recorded_by_user_id: session.userId,
      recorded_by_name: session.name,
      verification_status: "unverified",
    }],
  };

  // A new number is drawn each time the database says it is taken, which at these lengths is almost never.
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
    const identifier = v.identifierKind ? generateIdentifier(v.identifierKind) : null;
    try {
      const created = await asBackend<{ insert_animals_one: { public_id: string } }>(
        `mutation($o: animals_insert_input!) { insert_animals_one(object: $o) { public_id } }`,
        {
          o: {
            name: v.name,
            category_id: category.id,
            breed: v.breed || null,
            kind: group ? "group" : "individual",
            quantity: v.quantity,
            gender: v.gender,
            date_of_birth: v.dateOfBirth || null,
            owner_user_id: sellerId ? null : session.userId,
            owner_seller_id: sellerId ?? null,
            status,
            identifier_kind: identifier ? v.identifierKind : null,
            identifier_value: identifier,
            city: lookup.users_by_pk?.city ?? null,
            district: lookup.users_by_pk?.district ?? null,
            verification_status: verification,
            asking_price: status === "for_sale" ? Number(v.askingPrice) : null,
            animal_records: record,
          },
        },
      );
      return { ok: true, id: created.insert_animals_one.public_id };
    } catch (error) {
      const taken = error instanceof HasuraError && /animals_identifier_value_key|uniqueness violation/i.test(error.message);
      if (!taken || !identifier) throw error;
    }
  }
  return { ok: false, message: "We could not issue a unique ID number just now. Please try again." };
};

export type SaleChangeResult = { ok: true } | { ok: false; message: string };

/** A seller offers one of their private animals for sale. It then waits for eFarm to approve it before it appears in the marketplace. */
export const offerAnimalForSale = async (session: Session | null, publicId: string, rawPrice: unknown): Promise<SaleChangeResult> => {
  if (!session || session.role !== "seller" || !session.sellerId) return { ok: false, message: "Only sellers can offer animals for sale." };
  const price = salePriceSchema.safeParse(rawPrice);
  if (!price.success) return { ok: false, message: price.error.issues[0].message };
  const result = await asBackend<{ update_animals: { affected_rows: number } }>(
    `mutation($id: String!, $seller: uuid!, $price: numeric!) {
      update_animals(
        where: { public_id: { _eq: $id }, owner_seller_id: { _eq: $seller }, status: { _eq: "not_for_sale" }, quantity: { _gte: 1 } }
        _set: { status: "for_sale", verification_status: "pending", asking_price: $price }
      ) { affected_rows }
    }`,
    { id: publicId, seller: session.sellerId, price: Number(price.data) },
  );
  return result.update_animals.affected_rows > 0 ? { ok: true } : { ok: false, message: "This animal can't be offered for sale." };
};

/** A seller takes an animal back off the sale list. Only while it is waiting or was turned down: a live listing is not touched here. */
export const withdrawAnimalFromSale = async (session: Session | null, publicId: string): Promise<SaleChangeResult> => {
  if (!session || session.role !== "seller" || !session.sellerId) return { ok: false, message: "Only sellers can change a sale." };
  const result = await asBackend<{ update_animals: { affected_rows: number } }>(
    `mutation($id: String!, $seller: uuid!) {
      update_animals(
        where: { public_id: { _eq: $id }, owner_seller_id: { _eq: $seller }, status: { _eq: "for_sale" }, verification_status: { _in: ["pending", "rejected"] } }
        _set: { status: "not_for_sale", verification_status: "not_required", asking_price: null }
      ) { affected_rows }
    }`,
    { id: publicId, seller: session.sellerId },
  );
  return result.update_animals.affected_rows > 0 ? { ok: true } : { ok: false, message: "This animal can't be taken off sale here." };
};
