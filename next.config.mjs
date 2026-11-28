/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  experimental: {
    cpus: 1,
    workerThreads: false,
    serverComponentsExternalPackages: ["mysql2"],
  },
  webpack: (config) => {
    config.cache = false;
    return config;
  },
};

export default nextConfig;
