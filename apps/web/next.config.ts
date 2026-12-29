import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@landoro/core", "@landoro/db"],
  serverExternalPackages: ["@electric-sql/pglite", "pg", "@react-pdf/renderer"],
  turbopack: { root: path.resolve(import.meta.dirname, "../..") },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  devIndicators: false,
};
export default config;
