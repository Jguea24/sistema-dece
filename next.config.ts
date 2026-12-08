import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

// Versión y commit visibles en el pie del menú (se fijan al compilar)
const { version } = JSON.parse(readFileSync("./package.json", "utf8")) as { version: string };
const commit = (process.env.APP_COMMIT ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7);

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  poweredByHeader: false,
  env: {
    APP_VERSION: version,
    APP_COMMIT: commit,
  },
  // Cabeceras de seguridad básicas para todas las rutas
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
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
