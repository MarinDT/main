import type { NextConfig } from "next";
import paquete from "./package.json" with { type: "json" };

const nextConfig: NextConfig = {
  // La versión se muestra en el menú de la app (ver CHANGELOG.md).
  env: { NEXT_PUBLIC_VERSION: paquete.version },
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
