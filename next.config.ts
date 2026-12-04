import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Share-card fonts are read from disk at request time.
  outputFileTracingIncludes: { "/api/card": ["./assets/fonts/**"], "/api/actions/ice/icon": ["./assets/fonts/**"], "/opengraph-image": ["./assets/fonts/**"], "/twitter-image": ["./assets/fonts/**"] },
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
