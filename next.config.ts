import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Adresses de cet ordinateur sur le réseau local. Next.js bloque sinon les
// scripts de `npm run dev` ouverts depuis un téléphone. Sans effet en production.
const localAddresses = Object.values(networkInterfaces())
  .flatMap((addresses) => addresses ?? [])
  .filter(({ family, internal }) => family === "IPv4" && !internal)
  .map(({ address }) => address);

const nextConfig: NextConfig = {
  allowedDevOrigins: localAddresses,
  cacheComponents: true,
  partialPrefetching: true,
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
