import type { MetadataRoute } from "next";

const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** Search engines may read the public pages. Signed-in areas, receipts and payment pages are kept out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/seller", "/vet", "/admin", "/api", "/verify", "/pay", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
