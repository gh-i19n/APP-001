import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(__dirname, "../.."),
  transpilePackages: [
    "@eventorch/public-portals",
    "@eventorch/ui",
    "@eventorch/icons",
    "@eventorch/config",
    "@eventorch/api",
    "@eventorch/event-documents",
  ],
  compress: false,
  images: {
    remotePatterns: [{ hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
