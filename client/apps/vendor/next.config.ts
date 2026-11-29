import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Locally and in Docker the pnpm workspace root (client/) is the tracing
  // root. Vercel sets VERCEL=1 and resolves the root itself from the
  // repository root; forcing client/ there makes it look for .next under
  // /vercel/path0/apps/<app> and fail with ENOENT after a successful build.
  ...(process.env.VERCEL
    ? {}
    : { outputFileTracingRoot: path.resolve(__dirname, "../..") }),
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
