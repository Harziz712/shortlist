import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@shortlist/core", "@shortlist/db"],
  serverExternalPackages: ["@electric-sql/pglite", "pg", "@react-pdf/renderer"],
  turbopack: { root: path.resolve(import.meta.dirname, "../..") },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  devIndicators: false,
};
export default config;
