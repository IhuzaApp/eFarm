import type { MetadataRoute } from "next";
import { getMarketItems } from "@/server/dal/market";
import { listVetListings } from "@/server/dal/vets";

const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** The public pages, every listing a visitor can see and every vet who can be booked, so search engines can find them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = ["", "/marketplace", "/vets", "/sell"].map((path) => ({ url: `${base}${path}`, lastModified: now, changeFrequency: "daily", priority: path === "" ? 1 : 0.8 }));
  const [items, vets] = await Promise.all([getMarketItems().catch(() => []), listVetListings().catch(() => [])]);
  return [
    ...fixed,
    ...items.map((i) => ({ url: `${base}/${i.kind === "pet" ? "pets" : "farm"}/${i.id}`, lastModified: i.listedAt ? new Date(i.listedAt) : now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...vets.map((v) => ({ url: `${base}/vets/${v.id}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
