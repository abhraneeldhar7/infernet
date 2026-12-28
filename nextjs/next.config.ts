import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    staleTimes: {
      dynamic: 300,
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.clerk.com",
      },
      {
        protocol: "https",
        hostname: "yearlong-jon-patrilineal.ngrok-free.dev",
      },
      {
        protocol: "https",
        hostname: "br-snowy-band-bdatu6ut.storage.c-8.us-east-2.aws.neon.tech",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;