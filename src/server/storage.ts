import "server-only";

/**
 * Supabase Storage over its REST API. The service key stays on the server, buckets are private, and files only
 * ever reach a browser through our own /media route after it has checked who is asking.
 */

const config = () => {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Storage is not configured on the server.");
  return { url, headers: { authorization: `Bearer ${key}`, apikey: key } };
};

const objectUrl = (url: string, bucket: string, path: string) =>
  `${url}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;

export const putObject = async (bucket: string, path: string, body: Uint8Array, contentType: string): Promise<boolean> => {
  const { url, headers } = config();
  const res = await fetch(objectUrl(url, bucket, path), {
    method: "POST",
    headers: { ...headers, "content-type": contentType, "x-upsert": "false" },
    body: body as BodyInit,
    cache: "no-store",
  });
  return res.ok;
};

/** The file's bytes as a stream, or null when it is missing. */
export const getObject = async (bucket: string, path: string): Promise<ReadableStream<Uint8Array> | null> => {
  const { url, headers } = config();
  const res = await fetch(objectUrl(url, bucket, path), { headers, cache: "no-store" });
  return res.ok ? res.body : null;
};

export const removeObject = async (bucket: string, path: string): Promise<boolean> => {
  const { url, headers } = config();
  const res = await fetch(objectUrl(url, bucket, path), { method: "DELETE", headers, cache: "no-store" });
  return res.ok;
};
