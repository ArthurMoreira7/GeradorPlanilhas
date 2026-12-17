import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function conectar() {
  const url = process.env.DATABASE_URL || "file:./dados/uniautos.db";

  if (url.startsWith("file:")) {
    if (process.env.VERCEL) {
      // Na Vercel o disco é descartado: gravar em arquivo perderia os dados.
      throw new Error("Configure DATABASE_URL e DATABASE_AUTH_TOKEN na Vercel.");
    }
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  }

  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
  return drizzle(client, { schema });
}

// Conecta só no primeiro uso, para que o build não precise de banco. Em
// desenvolvimento a conexão sobrevive ao hot reload.
const global = globalThis as unknown as { uniautosDb?: ReturnType<typeof conectar> };

export function db() {
  return (global.uniautosDb ??= conectar());
}
