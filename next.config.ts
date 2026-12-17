import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Pets and farm animals are shown together now. Keep old split-up links working.
  async redirects() {
    return [
      { source: "/farm", destination: "/marketplace", permanent: false },
      { source: "/dashboard/my-pets", destination: "/dashboard/my-animals", permanent: false },
      { source: "/dashboard/my-farm", destination: "/dashboard/my-animals", permanent: false },
      { source: "/seller/farm", destination: "/seller/listings", permanent: false },
    ];
  },
  // Sending photos in a form is larger than the default limit, even after the browser shrinks them.
  // Pages here depend on who is signed in, so Next's automatic "instant navigation" check warns on every one in development. Only check routes that ask for it.
  experimental: { serverActions: { bodySizeLimit: "12mb" }, instantInsights: { validationLevel: "manual-warning" } },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "img.freepik.com" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
