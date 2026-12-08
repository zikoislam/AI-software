/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Standalone output for smaller, predictable Docker runtime images
  output: "standalone",
  serverExternalPackages: ["axios"],
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  async rewrites() {
    // Browser should call same-origin /api/v1; Next proxies to the backend.
    // In Docker/compose set NEXT_PUBLIC_BACKEND_URL=http://api:5000/api/v1 (server-side only).
    const backend = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5000/api/v1").replace(/\/+$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backend}/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
