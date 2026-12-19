import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Valores colados em painéis costumam vir com um Enter ou espaço no fim, e uma
// quebra de linha no endereço derruba a conexão com "Invalid URL".
const variavel = (nome: string) => process.env[nome]?.trim() || undefined;

function conectar() {
  const url = variavel("DATABASE_URL") ?? "file:./dados/uniautos.db";
  const authToken = variavel("DATABASE_AUTH_TOKEN");

  if (url.startsWith("file:")) {
    if (process.env.VERCEL) {
      // Na Vercel o disco é descartado: gravar em arquivo perderia os dados.
      throw new Error("Configure DATABASE_URL e DATABASE_AUTH_TOKEN na Vercel.");
    }
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  } else {
    if (!/^(libsql|https?|wss?):\/\/[^\s/]+/.test(url)) {
      throw new Error(
        "DATABASE_URL não é um endereço válido. Ela deve ser parecida com libsql://seu-banco.turso.io, sem aspas nem espaços.",
      );
    }
    if (!authToken && url.includes(".turso.io")) {
      throw new Error("DATABASE_URL aponta para o Turso, mas DATABASE_AUTH_TOKEN está vazio.");
    }
  }

  const client = createClient({ url, authToken });
  return drizzle(client, { schema });
}

// Conecta só no primeiro uso, para que o build não precise de banco. Em
// desenvolvimento a conexão sobrevive ao hot reload.
const global = globalThis as unknown as { uniautosDb?: ReturnType<typeof conectar> };

export function db() {
  return (global.uniautosDb ??= conectar());
}
