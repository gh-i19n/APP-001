import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/events/:eventId/coordination/vendors",
        destination: "/events/:eventId/coordination/services?view=SOURCING",
        permanent: false,
      },
    ];
  },
  // Locally and in Docker the pnpm workspace root (client/) is the tracing
  // root. Vercel sets VERCEL=1 and resolves the root itself from the
  // repository root; forcing client/ there makes it look for .next under
  // /vercel/path0/apps/<app> and fail with ENOENT after a successful build.
  ...(process.env.VERCEL
    ? {}
    : { outputFileTracingRoot: path.resolve(__dirname, "../..") }),
  // "standalone" makes `next build` trace every file this app actually
  // needs at runtime (its own compiled code, plus only the node_modules it
  // imports from — not the whole pnpm workspace) into .next/standalone.
  // That folder is a minimal, self-contained Node server you can run with
  // `node server.js`, no `pnpm install` required at runtime. Without this,
  // a Docker image would have to ship the entire monorepo's node_modules
  // just to run one app — far bigger and slower to build. This only
  // affects `next build` output shape; `next dev` is unaffected.
  output: "standalone",
  transpilePackages: [
    "@eventorch/tool-registry",
    "@eventorch/tool-venue-rfp",
    "@eventorch/ui",
    "@eventorch/icons",
    "@eventorch/config",
    "@eventorch/api",
    "@eventorch/event-documents",
  ],
  serverExternalPackages: ["msw"],
  compress: false,
  turbopack: {
    rules: {
      "*.svg": {
        loaders: [
          {
            loader: "@svgr/webpack",
            options: { svgo: false },
          },
        ],
        as: "*.js",
      },
    },
  },
  images: {
    remotePatterns: [
      {
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

export default nextConfig;
