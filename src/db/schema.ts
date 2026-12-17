import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { PAGAMENTOS, TIPOS } from "../lib/lancamento";

const agora = sql`(unixepoch())`;

export const usuarios = sqliteTable("usuarios", {
  id: integer().primaryKey({ autoIncrement: true }),
  nome: text().notNull(),
  login: text().notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  criadoEm: integer("criado_em", { mode: "timestamp" }).notNull().default(agora),
});

export const sessoes = sqliteTable("sessoes", {
  // Guardamos só o hash: quem ler o banco não consegue usar a sessão.
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: integer("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  expiraEm: integer("expira_em", { mode: "timestamp" }).notNull(),
});

export const tentativasLogin = sqliteTable("tentativas_login", {
  chave: text().primaryKey(),
  quantidade: integer().notNull(),
  expiraEm: integer("expira_em", { mode: "timestamp" }).notNull(),
});

export const lancamentos = sqliteTable(
  "lancamentos",
  {
    id: text().primaryKey(),
    data: text().notNull(),
    descricao: text().notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    tipo: text({ enum: TIPOS }).notNull(),
    pagamento: text({ enum: PAGAMENTOS }).notNull(),
    criadoPor: integer("criado_por").references(() => usuarios.id, { onDelete: "set null" }),
    criadoEm: integer("criado_em", { mode: "timestamp" }).notNull().default(agora),
    atualizadoEm: integer("atualizado_em", { mode: "timestamp" }).notNull().default(agora),
  },
  (t) => [
    index("lancamentos_data_idx").on(t.data),
    check("valor_positivo", sql`${t.valorCentavos} > 0`),
    check("tipo_valido", sql`${t.tipo} in ('receita', 'despesa')`),
    check("pagamento_valido", sql`${t.pagamento} in ('pix', 'dinheiro', 'cartao')`),
  ],
);
