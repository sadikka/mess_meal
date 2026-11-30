import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@smart-mess/shared', '@smart-mess/types'],
};

export default nextConfig;
