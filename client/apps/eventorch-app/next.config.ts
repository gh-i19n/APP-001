import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // "standalone" makes `next build` trace every file this app actually
  // needs at runtime (its own compiled code, plus only the node_modules it
  // imports from — not the whole pnpm workspace) into .next/standalone.
  // That folder is a minimal, self-contained Node server you can run with
  // `node server.js`, no `pnpm install` required at runtime. Without this,
  // a Docker image would have to ship the entire monorepo's node_modules
  // just to run one app — far bigger and slower to build. This only
  // affects `next build` output shape; `next dev` is unaffected.
  output: 'standalone',
  transpilePackages: ['@eventorch/ui'],
  serverExternalPackages: ['msw'],
  compress: false,
  turbopack: {
    rules: {
      '*.svg': {
        loaders: [
          {
            loader: '@svgr/webpack',
            options: { svgo: false },
          },
        ],
        as: '*.js',
      },
    },
  },
  images: {
    remotePatterns: [
      {
        hostname: 'res.cloudinary.com',
      },
    ],
  },
}

export default nextConfig
