const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const h = { authorization: `Bearer ${key}`, apikey: key, "content-type": "application/json" };
const buckets = [
  { id: "animal-photos", name: "animal-photos", public: false, file_size_limit: 5 * 1024 * 1024, allowed_mime_types: ["image/jpeg", "image/png", "image/webp"] },
  { id: "animal-documents", name: "animal-documents", public: false, file_size_limit: 10 * 1024 * 1024, allowed_mime_types: ["image/jpeg", "image/png", "image/webp", "application/pdf"] },
];
for (const b of buckets) {
  const r = await fetch(`${base}/storage/v1/bucket`, { method: "POST", headers: h, body: JSON.stringify(b) });
  console.log(b.name, r.status, (await r.text()).slice(0, 120));
}
const l = await fetch(`${base}/storage/v1/bucket`, { headers: h });
console.log((await l.json()).map((b) => `${b.name}:${b.public ? "public" : "private"}`).join(", "));
