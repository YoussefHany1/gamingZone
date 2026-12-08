import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // Ensure workspace packages are properly resolved by Turbopack
  transpilePackages: ["@gaming-zone/locales", "@gaming-zone/core", "@gaming-zone/utils"],
  poweredByHeader: false,
  // The Firestore web SDK generates code with `new Function`, which is not
  // allowed in the Workers runtime. Server bundles still evaluate client
  // components during SSR, so alias the import to an inert stub there. The
  // browser keeps using the real SDK via its underlying package.
  turbopack: {
    resolveAlias: {
      "firebase/firestore": {
        browser: "@firebase/firestore",
        default: "./src/lib/firebase-firestore-server-stub.ts",
      },
    },
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      // Allowlist tightened after audit; add new hosts explicitly with justification.
      // Appwrite (common endpoints)
      { protocol: "https", hostname: "fra.cloud.appwrite.io" },
      { protocol: "https", hostname: "cloud.appwrite.io" },
      // Firebase Storage
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      // Cloudinary (banners/avatars) + Google account avatars
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      // Common CDNs / game/news image hosts seen in codebase
      { protocol: "https", hostname: "cdn.cloudflare.steamstatic.com" },
      { protocol: "https", hostname: "steamcdn-a.akamaihd.net" },
      { protocol: "https", hostname: "cdn.akamai.steamstatic.com" },
      { protocol: "https", hostname: "media.rawg.io" },
      { protocol: "https", hostname: "images.igdb.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
    ],
  },
  async headers() {
    return [
      // Security headers for all routes
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // Public HTML pages: six-figure crawler traffic makes per-request renders
      // CPU-bound, so let the edge hold each page for 15 minutes and serve it
      // stale for up to a minute while revalidating. Private/auth surfaces are
      // excluded here and forced to no-store in the rules below.
      {
        source: "/:locale(en|ar)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=900, stale-while-revalidate=60",
          },
        ],
      },
      {
        source:
          "/:locale(en|ar)/:path((?!auth/|auth$|profile/|profile$|chat/|chat$).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=900, stale-while-revalidate=60",
          },
        ],
      },
      {
        source: "/:locale(en|ar)/auth/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/:locale(en|ar)/profile/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/:locale(en|ar)/chat/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
      // Static Next.js assets are content-hashed — safe to cache forever
      {
        source: "/_next/static/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Android App Links — assetlinks.json must be served as JSON
      {
        source: "/.well-known/assetlinks.json",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      // iOS Universal Links — AASA must be served as JSON (no .json extension)
      {
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
    ];
  },
};

export default nextConfig;

// Exposes local Cloudflare bindings to `next dev` and validates the adapter setup.
initOpenNextCloudflareForDev();
