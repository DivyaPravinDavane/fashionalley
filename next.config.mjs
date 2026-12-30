/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: "/shipping", destination: "/info/3", permanent: false },
      { source: "/privacy-policy", destination: "/info/8", permanent: false },
      { source: "/privacy", destination: "/info/8", permanent: false },
      { source: "/private", destination: "/info/8", permanent: false },
      { source: "/return-policy", destination: "/info/7", permanent: false },
      { source: "/delivery-information", destination: "/info/3", permanent: false },
    ];
  },
  experimental: {
    cpus: 1,
    workerThreads: false,
    serverComponentsExternalPackages: ["mysql2"],
    staleTimes: {
      dynamic: 0,
      static: 0,
    },
  },
  webpack: (config) => {
    config.cache = false;
    return config;
  },
};

export default nextConfig;
