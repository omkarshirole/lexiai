import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: process.cwd() },
  experimental: {
    optimizeCss: true,
    staleTimes: { dynamic: 30, static: 300 },
  },

  compress: true,

};

export default nextConfig;
