import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import path from "node:path";

export default function nextConfig(phase: string): NextConfig {
  return {
    // Isolates local `npm run dev` (.next-dev) from `npm run build` (.next)
    // so running builds never corrupts an active dev server on Windows,
    // while keeping standard `.next` for production & Vercel deployments.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    reactStrictMode: true,
    outputFileTracingRoot: path.resolve(__dirname),
    images: {
      remotePatterns: [
        { protocol: "https", hostname: "covers.openlibrary.org" },
        { protocol: "https", hostname: "books.google.com" },
        { protocol: "https", hostname: "lh3.googleusercontent.com" },
        { protocol: "https", hostname: "inventaire.io" },
        { protocol: "https", hostname: "api.inventaire.io" },
        { protocol: "https", hostname: "commons.wikimedia.org" },
      ],
    },
  };
}
