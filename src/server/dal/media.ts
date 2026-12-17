import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  MAX_PER_TARGET, bucketFor, detectType, extensionOf, maxBytesFor, type MediaItem, type MediaKind, type UploadResult,
} from "@/lib/media";
import { asBackend } from "@/server/hasura";
import { getObject, putObject, removeObject } from "@/server/storage";
import type { Session } from "@/server/session";

/**
 * Who may see or change a stored file. Hasura roles cannot read the media table at all, so every rule lives here:
 * - Photos of an animal that is verified and for sale or adoption (or has an active listing) are public. Otherwise only the owner, admins and vets who looked the animal up.
 * - Vaccination cards, certificates and medical documents: the owner, admins, and vets who looked the animal up.
 * - A seller's verification documents: that seller and admins.
 * - Identity files (ID or passport, selfie, vet certificate) given at sign-up: only that person and admins.
 */

const uuid = z.string().uuid();
const documentKinds: MediaKind[] = ["vaccination_card", "certificate", "medical_document"];
const publicStatuses = ["for_sale", "adoption", "upcoming", "reserved"];
export const isMediaKind = (v: unknown): v is MediaKind => typeof v === "string" && ["animal_photo", ...documentKinds, "seller_document"].includes(v);

interface AnimalAccess {
  id: string;
  public_id: string;
  owner_user_id: string | null;
  status: string;
  verification_status: string;
  owner_seller: { user_id: string } | null;
  listings: { id: string }[];
}

const animalAccessFields = `id public_id owner_user_id status verification_status owner_seller { user_id } listings(where: { status: { _eq: "active" } }, limit: 1) { id }`;

const isOwner = (session: Session, a: AnimalAccess) => a.owner_user_id === session.userId || a.owner_seller?.user_id === session.userId;
const isListed = (a: AnimalAccess) => (publicStatuses.includes(a.status) && a.verification_status === "verified") || a.listings.length > 0;

const vetLookedUp = async (session: Session, animalId: string): Promise<boolean> => {
  if (session.role !== "vet") return false;
  const data = await asBackend<{ animal_access_log: { id: string }[] }>(
    `query($a: uuid!, $u: uuid!) { animal_access_log(where: { animal_id: { _eq: $a }, accessed_by: { _eq: $u } }, limit: 1) { id } }`,
    { a: animalId, u: session.userId },
  );
  return data.animal_access_log.length > 0;
};

/** Whether this viewer may see an animal's photos and documents. `session` is null for visitors who are signed out. */
const canSeeAnimalMedia = async (session: Session | null, a: AnimalAccess, kind: MediaKind): Promise<boolean> => {
  if (kind === "animal_photo" && isListed(a)) return true;
  if (!session) return false;
  if (session.role === "admin" || isOwner(session, a)) return true;
  return vetLookedUp(session, a.id);
};

/* ---------- Upload ---------- */

const findAnimal = async (publicId: string): Promise<AnimalAccess | undefined> => {
  const data = await asBackend<{ animals: AnimalAccess[] }>(
    `query($p: String!) { animals(where: { public_id: { _eq: $p } }, limit: 1) { ${animalAccessFields} } }`,
    { p: publicId },
  );
  return data.animals[0];
};

export const uploadMedia = async (session: Session | null, kind: unknown, targetRaw: unknown, file: unknown): Promise<UploadResult> => {
  if (!session) return "signed-out";
  if (!isMediaKind(kind) || typeof targetRaw !== "string" || !(file instanceof File) || file.size === 0) return "invalid";
  if (file.size > maxBytesFor(kind)) return "too-big";

  let animal: AnimalAccess | undefined;
  let sellerId: string | undefined;

  if (kind === "seller_document") {
    // A seller can only add documents to their own profile.
    if (session.role !== "seller" || !session.sellerId || targetRaw !== session.sellerId) return "not-allowed";
    sellerId = session.sellerId;
  } else {
    animal = await findAnimal(targetRaw.trim().toUpperCase());
    if (!animal) return "not-found";
    const owner = isOwner(session, animal);
    // Owners add anything. A vet who has looked the animal up may add its documents, but not its photos.
    const vetOk = session.role === "vet" && kind !== "animal_photo" && (await vetLookedUp(session, animal.id));
    if (!owner && !vetOk) return "not-allowed";
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectType(bytes);
  if (!type || (kind === "animal_photo" && type === "application/pdf")) return "bad-type";

  const scope = animal ? { animal_id: { _eq: animal.id } } : { seller_id: { _eq: sellerId } };
  const count = await asBackend<{ media_files_aggregate: { aggregate: { count: number } } }>(
    `query($w: media_files_bool_exp!) { media_files_aggregate(where: $w) { aggregate { count } } }`,
    { w: { ...scope, kind: { _eq: kind } } },
  );
  if (count.media_files_aggregate.aggregate.count >= MAX_PER_TARGET[kind]) return "too-many";

  // The stored name is made here. Nothing from the uploaded file name reaches the path.
  const path = `${animal?.id ?? `sellers/${sellerId}`}/${randomUUID()}.${extensionOf(type)}`;
  const bucket = bucketFor(kind);
  if (!(await putObject(bucket, path, bytes, type))) return "storage-failed";

  const originalName = file.name.replace(/[\u0000-\u001f\\/]/g, "").slice(0, 120) || "file";
  try {
    await asBackend(
      `mutation($o: media_files_insert_input!) { insert_media_files_one(object: $o) { id } }`,
      { o: { kind, bucket, path, content_type: type, size_bytes: bytes.length, original_name: originalName, animal_id: animal?.id, seller_id: sellerId, uploaded_by_user_id: session.userId } },
    );
  } catch {
    await removeObject(bucket, path);
    return "storage-failed";
  }
  return "done";
};

/* ---------- Viewing ---------- */

interface MediaRow {
  id: string;
  kind: MediaKind;
  bucket: string;
  path: string;
  content_type: string;
  original_name: string;
  uploaded_by_user_id: string | null;
  animal: AnimalAccess | null;
  seller: { user_id: string } | null;
  user_id: string | null;
}

const mediaFields = `id kind bucket path content_type original_name uploaded_by_user_id user_id animal { ${animalAccessFields} } seller { user_id }`;

/** The stream and type for one file, when this viewer may see it. */
export const openMedia = async (session: Session | null, id: string): Promise<{ body: ReadableStream<Uint8Array>; type: string; name: string; isPublic: boolean } | null> => {
  if (!uuid.safeParse(id).success) return null;
  const data = await asBackend<{ media_files_by_pk: MediaRow | null }>(`query($id: uuid!) { media_files_by_pk(id: $id) { ${mediaFields} } }`, { id });
  const m = data.media_files_by_pk;
  if (!m) return null;

  let allowed: boolean;
  let isPublic = false;
  if (m.animal) {
    allowed = await canSeeAnimalMedia(session, m.animal, m.kind);
    isPublic = m.kind === "animal_photo" && isListed(m.animal);
  } else {
    allowed = !!session && (session.role === "admin" || m.seller?.user_id === session.userId || m.user_id === session.userId);
  }
  if (!allowed) return null;

  const body = await getObject(m.bucket, m.path);
  return body ? { body, type: m.content_type, name: m.original_name, isPublic } : null;
};

export const deleteMedia = async (session: Session | null, id: string): Promise<boolean> => {
  if (!session || !uuid.safeParse(id).success) return false;
  const data = await asBackend<{ media_files_by_pk: MediaRow | null }>(`query($id: uuid!) { media_files_by_pk(id: $id) { ${mediaFields} } }`, { id });
  const m = data.media_files_by_pk;
  if (!m) return false;
  const mine = m.uploaded_by_user_id === session.userId;
  // Identity files given at sign-up are evidence for the check, so nobody can remove them afterwards.
  const allowed = m.user_id ? false : m.animal ? mine || isOwner(session, m.animal) : m.seller?.user_id === session.userId;
  if (!allowed) return false;
  // Remove the row first so the file is never shown again, then the stored object.
  await asBackend(`mutation($id: uuid!) { delete_media_files_by_pk(id: $id) { id } }`, { id });
  await removeObject(m.bucket, m.path);
  return true;
};

/* ---------- Lists for pages ---------- */

interface ListedRow {
  id: string;
  kind: MediaKind;
  original_name: string;
  content_type: string;
  created_at: string;
  uploaded_by_user_id: string | null;
  uploaded_by_user: { full_name: string } | null;
}

const toItem = (session: Session, r: ListedRow, canDeleteAll: boolean): MediaItem => ({
  id: r.id,
  kind: r.kind,
  name: r.original_name,
  isImage: r.content_type.startsWith("image/"),
  url: `/media/${r.id}`,
  uploadedBy: r.uploaded_by_user?.full_name,
  at: r.created_at,
  canDelete: canDeleteAll || r.uploaded_by_user_id === session.userId,
});

const listedFields = "id kind original_name content_type created_at uploaded_by_user_id uploaded_by_user { full_name }";

/** Everything attached to one animal that this viewer may see. */
export const listAnimalMedia = async (session: Session, publicId: string): Promise<MediaItem[]> => {
  const animal = await findAnimal(publicId);
  if (!animal) return [];
  const [documents, photos] = [await canSeeAnimalMedia(session, animal, "vaccination_card"), await canSeeAnimalMedia(session, animal, "animal_photo")];
  if (!documents && !photos) return [];
  const data = await asBackend<{ media_files: ListedRow[] }>(
    `query($a: uuid!) { media_files(where: { animal_id: { _eq: $a } }, order_by: { created_at: asc }) { ${listedFields} } }`,
    { a: animal.id },
  );
  const owner = isOwner(session, animal);
  return data.media_files.filter((r) => (r.kind === "animal_photo" ? photos : documents)).map((r) => toItem(session, r, owner));
};

/** The first photo of each animal, for cards and lists. The caller has already limited which animals the viewer can see. */
export const animalCovers = async (publicIds: string[]): Promise<Map<string, string>> => {
  const covers = new Map<string, string>();
  if (publicIds.length === 0) return covers;
  const data = await asBackend<{ media_files: { id: string; animal: { public_id: string } }[] }>(
    `query($ids: [String!]!) {
      media_files(where: { kind: { _eq: "animal_photo" }, animal: { public_id: { _in: $ids } } }, order_by: { created_at: asc }) { id animal { public_id } }
    }`,
    { ids: publicIds },
  );
  for (const m of data.media_files) if (!covers.has(m.animal.public_id)) covers.set(m.animal.public_id, `/media/${m.id}`);
  return covers;
};

/** Photos for marketplace listings, keyed by listing ID. Only for listings that are public. */
export const listingPhotos = async (listingIds: string[]): Promise<Map<string, string[]>> => {
  const photos = new Map<string, string[]>();
  if (listingIds.length === 0) return photos;
  const data = await asBackend<{ listings: { id: string; animal: { media_files: { id: string }[] } | null }[] }>(
    `query($ids: [uuid!]!) {
      listings(where: { id: { _in: $ids }, status: { _in: ["active", "sold"] } }) {
        id animal { media_files(where: { kind: { _eq: "animal_photo" } }, order_by: { created_at: asc }, limit: 8) { id } }
      }
    }`,
    { ids: listingIds },
  );
  for (const l of data.listings) photos.set(l.id, (l.animal?.media_files ?? []).map((m) => `/media/${m.id}`));
  return photos;
};

/** The signed-in seller's verification documents. */
export const listMySellerDocuments = async (session: Session): Promise<MediaItem[]> => {
  if (session.role !== "seller" || !session.sellerId) return [];
  const data = await asBackend<{ media_files: ListedRow[] }>(
    `query($s: uuid!) { media_files(where: { seller_id: { _eq: $s } }, order_by: { created_at: asc }) { ${listedFields} } }`,
    { s: session.sellerId },
  );
  return data.media_files.map((r) => toItem(session, r, true));
};

/** For admins: every seller that has uploaded documents, with the files. */
export const listSellerDocumentsForAdmin = async (session: Session): Promise<{ sellerId: string; name: string; status: string; items: MediaItem[] }[]> => {
  if (session.role !== "admin") return [];
  const data = await asBackend<{ sellers: { id: string; name: string; verification_status: string; media_files: ListedRow[] }[] }>(
    `{ sellers(where: { media_files: {} }, order_by: { name: asc }) { id name verification_status media_files(order_by: { created_at: asc }) { ${listedFields} } } }`,
  );
  return data.sellers.map((s) => ({ sellerId: s.id, name: s.name, status: s.verification_status, items: s.media_files.map((r) => toItem(session, r, false)) }));
};

/** The signed-in seller's own animals with their photos. */
export const listMyAnimalPhotos = async (
  session: Session,
): Promise<{ id: string; name: string; categoryId: string; breed: string; quantity: number; status: string; verification: string; items: MediaItem[] }[]> => {
  if (session.role !== "seller" || !session.sellerId) return [];
  const data = await asBackend<{ animals: { public_id: string; name: string; breed: string | null; quantity: number; status: string; verification_status: string; category: { slug: string }; media_files: ListedRow[] }[] }>(
    `query($s: uuid!) { animals(where: { owner_seller_id: { _eq: $s } }, order_by: [{ created_at: desc }]) {
      public_id name breed quantity status verification_status category { slug } media_files(where: { kind: { _eq: "animal_photo" } }, order_by: { created_at: asc }) { ${listedFields} }
    } }`,
    { s: session.sellerId },
  );
  return data.animals.map((a) => ({
    id: a.public_id, name: a.name, categoryId: a.category.slug, breed: a.breed ?? "", quantity: a.quantity, status: a.status, verification: a.verification_status,
    items: a.media_files.map((r) => toItem(session, r, true)),
  }));
};

/* ---------- Identity checks at sign-up ---------- */

export type IdentityKind = "identity_document" | "selfie" | "vet_certificate";
export interface IdentityUpload {
  kind: IdentityKind;
  file: File;
}

/** The kinds that must be pictures, because they are looked at as faces and cards. */
const imageOnly: IdentityKind[] = ["identity_document", "selfie"];

/** Checks the files before an account is made. Returns the problem for the first bad one, or nothing. */
export const checkIdentityFiles = async (uploads: IdentityUpload[]): Promise<{ kind: IdentityKind; message: string } | undefined> => {
  for (const { kind, file } of uploads) {
    if (file.size === 0) return { kind, message: "Add this file." };
    if (file.size > maxBytesFor(kind)) return { kind, message: "That file is too large. Use one under 10 MB." };
    const type = detectType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!type || (imageOnly.includes(kind) && type === "application/pdf")) {
      return { kind, message: imageOnly.includes(kind) ? "Use a JPG, PNG or WebP photo." : "Use a JPG, PNG, WebP or PDF file." };
    }
  }
  return undefined;
};

/** Stores the sign-up files for one new user. If any step fails, nothing is left behind and false is returned. */
export const saveIdentityFiles = async (userId: string, uploads: IdentityUpload[]): Promise<boolean> => {
  const stored: { bucket: string; path: string }[] = [];
  try {
    for (const { kind, file } of uploads) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const type = detectType(bytes);
      if (!type) throw new Error("bad type");
      const bucket = bucketFor(kind);
      const path = `users/${userId}/${randomUUID()}.${extensionOf(type)}`;
      if (!(await putObject(bucket, path, bytes, type))) throw new Error("storage");
      stored.push({ bucket, path });
      const originalName = kind === "selfie" ? "selfie.jpg" : file.name.replace(/[\u0000-\u001f\\/]/g, "").slice(0, 120) || "file";
      await asBackend(
        `mutation($o: media_files_insert_input!) { insert_media_files_one(object: $o) { id } }`,
        { o: { kind, bucket, path, content_type: type, size_bytes: bytes.length, original_name: originalName, user_id: userId, uploaded_by_user_id: userId } },
      );
    }
    return true;
  } catch {
    for (const s of stored) await removeObject(s.bucket, s.path);
    return false;
  }
};

export interface IdentitySubmission {
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  role: "seller" | "vet";
  status: string;
  idType?: "national_id" | "passport";
  idNumber?: string;
  submitted: string;
  items: MediaItem[];
}

/** For admins: who has sent an ID, a selfie and (for vets) a certificate, with the files, so they can be compared before approving. */
export const listIdentitySubmissions = async (session: Session, role: "seller" | "vet"): Promise<IdentitySubmission[]> => {
  if (session.role !== "admin") return [];
  const data = await asBackend<{ users: { id: string; full_name: string; email: string; phone: string | null; role: string; status: string; created_at: string; media_files: ListedRow[] }[] }>(
    `query($r: String!) { users(where: { role: { _eq: $r }, media_files: { kind: { _in: ["identity_document", "selfie", "vet_certificate"] } } }, order_by: { created_at: desc }) {
        id full_name email phone role status created_at
        media_files(where: { kind: { _in: ["identity_document", "selfie", "vet_certificate"] } }, order_by: { created_at: asc }) { ${listedFields} }
    } }`,
    { r: role === "vet" ? "veterinarian" : "seller" },
  );
  const ids = data.users.map((u) => u.id);
  const checks = ids.length
    ? await asBackend<{ identity_checks: { user_id: string; id_type: "national_id" | "passport"; id_number: string }[] }>(
        `query($ids: [uuid!]!) { identity_checks(where: { user_id: { _in: $ids } }) { user_id id_type id_number } }`,
        { ids },
      )
    : { identity_checks: [] };
  const byUser = new Map(checks.identity_checks.map((c) => [c.user_id, c]));
  return data.users.map((u) => ({
    userId: u.id, name: u.full_name, email: u.email, phone: u.phone, role, status: u.status, submitted: u.created_at,
    idType: byUser.get(u.id)?.id_type, idNumber: byUser.get(u.id)?.id_number,
    items: u.media_files.map((r) => toItem(session, r, false)),
  }));
};

/** For admins: one person's identity files (ID, selfie, certificate) and, for a seller, the verification documents they uploaded. */
export const listPersonFiles = async (session: Session, userId: string, sellerId?: string): Promise<MediaItem[]> => {
  if (session.role !== "admin") return [];
  const clauses: Record<string, unknown>[] = [{ user_id: { _eq: userId }, kind: { _in: ["identity_document", "selfie", "vet_certificate"] } }];
  if (sellerId) clauses.push({ seller_id: { _eq: sellerId }, kind: { _eq: "seller_document" } });
  const data = await asBackend<{ media_files: ListedRow[] }>(
    `query($where: media_files_bool_exp!) { media_files(where: $where, order_by: { created_at: asc }) { ${listedFields} } }`,
    { where: { _or: clauses } },
  );
  return data.media_files.map((r) => toItem(session, r, false));
};