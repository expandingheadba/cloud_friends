/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_BASE_PATH || "";
const nextConfig = {
  reactStrictMode: true,
  experimental: {},
  output: process.env.VERCEL ? undefined : "export",
  basePath,
  assetPrefix: basePath ? `${basePath}/` : undefined,
  trailingSlash: true,
  images: {
    unoptimized: true,
    remotePatterns: [],
  },
};

export default nextConfig;


