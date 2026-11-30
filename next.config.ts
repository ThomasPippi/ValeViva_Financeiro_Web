import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Esconde o indicador "N" do Next (e o badge de insights) no modo dev.
  devIndicators: false,
  // A tela antiga de OP (/ordem-producao) foi substituída pelas telas de /ordens
  async redirects() {
    return [
      {
        source: "/ordem-producao",
        has: [{ type: "query", key: "view", value: "nova" }],
        destination: "/ordens/nova",
        permanent: false,
      },
      { source: "/ordem-producao", destination: "/ordens", permanent: false },
    ];
  },
  // Repassa /backend/... para a API Spring (evita erro de CORS no navegador)
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${process.env.BACKEND_URL ?? "http://localhost:8080"}/:path*`,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        // `as: "*.css"` renomearia Foo.module.css para .css e quebraria os
        // CSS Modules; eles ficam com o processamento nativo do Next.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
