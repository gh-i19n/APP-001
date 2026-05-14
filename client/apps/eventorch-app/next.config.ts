import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
};

export default nextConfig;
