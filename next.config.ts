import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: 'https', hostname: 'images.pexels.com' }, { protocol: 'https', hostname: 'res.cloudinary.com' }] },
};
export default nextConfig;
