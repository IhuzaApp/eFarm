/** Shared by the server and the upload forms: which files are accepted, and how they are labelled. */

export type MediaKind = "animal_photo" | "vaccination_card" | "certificate" | "medical_document" | "seller_document" | "identity_document" | "selfie" | "vet_certificate";

export const mediaKindLabel: Record<MediaKind, string> = {
  animal_photo: "Photo",
  vaccination_card: "Vaccination card",
  certificate: "Certificate",
  medical_document: "Medical document",
  seller_document: "Verification document",
  identity_document: "ID or passport",
  selfie: "Selfie",
  vet_certificate: "Veterinary certificate",
};

export const photoBucket = "animal-photos";
export const documentBucket = "animal-documents";
export const bucketFor = (kind: MediaKind) => (kind === "animal_photo" ? photoBucket : documentBucket);

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const maxBytesFor = (kind: MediaKind) => (kind === "animal_photo" ? PHOTO_MAX_BYTES : DOCUMENT_MAX_BYTES);

/** How many of each kind one animal (or seller) may hold, so storage cannot be filled up. */
export const MAX_PER_TARGET: Record<MediaKind, number> = {
  animal_photo: 8, vaccination_card: 10, certificate: 10, medical_document: 20, seller_document: 10, identity_document: 2, selfie: 2, vet_certificate: 3,
};

export type DetectedType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

const extensions: Record<DetectedType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
export const extensionOf = (type: DetectedType) => extensions[type];

/** Decides the real type from the first bytes. The type the browser reports (and the file name) are never trusted. */
export const detectType = (bytes: Uint8Array): DetectedType | undefined => {
  const at = (i: number, ...v: number[]) => v.every((b, n) => bytes[i + n] === b);
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  if (at(0, 0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  return undefined;
};

/** A file attached to an animal or a seller, as the pages receive it. */
export interface MediaItem {
  id: string;
  kind: MediaKind;
  name: string;
  isImage: boolean;
  /** Where the browser loads it from. The server checks the viewer on every request. */
  url: string;
  uploadedBy?: string;
  at: string;
  /** Whether the signed-in viewer may remove it. */
  canDelete: boolean;
}

export type UploadResult = "done" | "signed-out" | "not-allowed" | "not-found" | "bad-type" | "too-big" | "too-many" | "storage-failed" | "invalid";

export const uploadMessages: Record<Exclude<UploadResult, "done">, string> = {
  "signed-out": "Sign in to upload files.",
  "not-allowed": "You can't add files here.",
  "not-found": "That animal could not be found.",
  "bad-type": "Use a JPG, PNG or WebP image, or a PDF for documents.",
  "too-big": "That file is too large. Photos can be up to 5 MB and documents up to 10 MB.",
  "too-many": "This already has the most files it can hold. Remove one first.",
  "storage-failed": "The file could not be saved. Try again in a moment.",
  invalid: "Choose a file to upload.",
};
