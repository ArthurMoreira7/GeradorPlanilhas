import type { NextConfig } from "next";

const config: NextConfig = {
  // Pacotes com binário nativo ou que leem arquivos: ficam fora do bundle.
  serverExternalPackages: ["@libsql/client", "libsql", "exceljs"],
  experimental: {
    // Planilhas importadas passam por uma Server Action (o padrão é 1 MB).
    serverActions: { bodySizeLimit: "4mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default config;
