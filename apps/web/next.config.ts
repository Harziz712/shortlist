import path from "node:path";
import type { NextConfig } from "next";

const root = path.resolve(import.meta.dirname, "../..");

const config: NextConfig = {
  transpilePackages: ["@landoro/core", "@landoro/db"],
  serverExternalPackages: ["@electric-sql/pglite", "pg", "@react-pdf/renderer"],
  turbopack: { root },
  outputFileTracingRoot: root,
  // The PDF fonts are read from disk, so they have to be shipped with that route.
  outputFileTracingIncludes: { "/api/cv/[id]": ["../../node_modules/@expo-google-fonts/noto-sans/{400Regular,700Bold}/*.ttf"] },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  devIndicators: false,
  poweredByHeader: false,
  headers: async () => [{
    source: "/(.*)",
    headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
    ],
  }],
};
export default config;
