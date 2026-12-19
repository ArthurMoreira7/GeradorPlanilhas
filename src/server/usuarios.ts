import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { lancamentos, sessoes, usuarios } from "@/db/schema";
import { hashDoToken } from "./auth";
import { conferirSenha, gerarHash } from "./senha";

export type UsuarioListado = { id: number; nome: string; login: string; criadoEm: Date };

export async function listarUsuarios(): Promise<UsuarioListado[]> {
  return db()
    .select({ id: usuarios.id, nome: usuarios.nome, login: usuarios.login, criadoEm: usuarios.criadoEm })
    .from(usuarios)
    .orderBy(asc(usuarios.nome));
}

/** Diferente do script do terminal, nunca troca a senha de quem já existe. */
export async function cadastrarUsuario(nome: string, login: string, senha: string) {
  const senhaHash = await gerarHash(senha);
  const criado = await db()
    .insert(usuarios)
    .values({ nome, login, senhaHash })
    .onConflictDoNothing({ target: usuarios.login })
    .returning({ id: usuarios.id });
  return criado.length ? ("criado" as const) : ("login-existe" as const);
}

/** Troca a própria senha. As outras sessões caem; a deste aparelho continua. */
export async function trocarSenha(usuarioId: number, atual: string, nova: string, tokenAtual: string) {
  const [usuario] = await db().select().from(usuarios).where(eq(usuarios.id, usuarioId));
  if (!usuario || !(await conferirSenha(atual, usuario.senhaHash))) return "senha-errada" as const;

  await db().batch([
    db().update(usuarios).set({ senhaHash: await gerarHash(nova) }).where(eq(usuarios.id, usuarioId)),
    db()
      .delete(sessoes)
      .where(and(eq(sessoes.usuarioId, usuarioId), ne(sessoes.tokenHash, hashDoToken(tokenAtual)))),
  ]);
  return "trocada" as const;
}

/**
 * Tira o acesso de alguém. Os lançamentos que a pessoa fez continuam no caixa.
 * Ninguém remove a si mesmo: assim sempre sobra pelo menos uma pessoa com acesso.
 */
export async function removerUsuario(id: number, quemRemove: number) {
  if (id === quemRemove) return "proprio" as const;
  // Feito à mão, sem depender de o SQLite estar com as chaves estrangeiras ligadas.
  const [, , removido] = await db().batch([
    db().update(lancamentos).set({ criadoPor: null }).where(eq(lancamentos.criadoPor, id)),
    db().delete(sessoes).where(eq(sessoes.usuarioId, id)),
    db().delete(usuarios).where(eq(usuarios.id, id)).returning({ id: usuarios.id }),
  ]);
  return removido.length ? ("removido" as const) : ("nao-existe" as const);
}
