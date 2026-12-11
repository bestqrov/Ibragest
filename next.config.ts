import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // racine du projet (évite qu'un lockfile parent décale le dossier standalone)
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
