import type { NextConfig } from "next";

const config: NextConfig = {
  // Não anuncia qual framework o site usa.
  poweredByHeader: false,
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
          // Só HTTPS por dois anos: impede que alguém na mesma rede rebaixe a conexão.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // O caixa não usa câmera, microfone nem localização.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Nenhum outro site pode embutir o caixa (complementa o X-Frame-Options).
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
        ],
      },
    ];
  },
};

export default config;
