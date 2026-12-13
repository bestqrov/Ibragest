import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // racine du projet (évite qu'un lockfile parent décale le dossier standalone)
  outputFileTracingRoot: __dirname,
  // photos des factures scannées (5 pages compressées au plus)
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
};

export default nextConfig;
