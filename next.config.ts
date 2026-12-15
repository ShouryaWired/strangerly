import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully static: the app is peer to peer, so it can be hosted anywhere for free.
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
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
