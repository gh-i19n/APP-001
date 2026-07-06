import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@eventorch/ui'],
  compress: false,
  images: {
    remotePatterns: [{ hostname: 'res.cloudinary.com' }],
  },
};

export default nextConfig;
