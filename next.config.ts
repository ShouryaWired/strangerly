import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully static: the app is peer to peer, so it can be hosted anywhere for free.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
