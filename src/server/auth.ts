import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessoes, tentativasLogin, usuarios } from "@/db/schema";
import { conferirSenha, gerarHash } from "./senha";

const DIAS_DE_SESSAO = 30;
const MAXIMO_DE_TENTATIVAS = 8;
const JANELA_MS = 15 * 60 * 1000;

export type Usuario = { id: number; nome: string };

export type ResultadoLogin =
  | { ok: true; token: string; expiraEm: Date }
  | { ok: false; motivo: "credenciais" | "bloqueado" };

export const hashDoToken = (token: string) => createHash("sha256").update(token).digest("hex");

// Comparado quando o login não existe, para a resposta demorar o mesmo tempo
// e não revelar quais logins são reais.
let hashFalso: Promise<string> | undefined;

/** Conta a tentativa e devolve quantas houve na janela atual. */
async function contarTentativa(chave: string, agora: Date): Promise<number> {
  const expiraEm = new Date(agora.getTime() + JANELA_MS);
  await db().delete(tentativasLogin).where(lt(tentativasLogin.expiraEm, agora));
  const [linha] = await db()
    .insert(tentativasLogin)
    .values({ chave, quantidade: 1, expiraEm })
    .onConflictDoUpdate({
      target: tentativasLogin.chave,
      set: { quantidade: sql`${tentativasLogin.quantidade} + 1` },
    })
    .returning({ quantidade: tentativasLogin.quantidade });
  return linha?.quantidade ?? 1;
}

export async function entrar(
  loginDigitado: string,
  senha: string,
  ip: string,
  agora = new Date(),
): Promise<ResultadoLogin> {
  const login = loginDigitado.trim().toLowerCase();
  const chave = `${login}|${ip}`;

  // Conta antes de conferir, para pedidos simultâneos não furarem o limite.
  if ((await contarTentativa(chave, agora)) > MAXIMO_DE_TENTATIVAS) {
    return { ok: false, motivo: "bloqueado" };
  }

  const [usuario] = await db().select().from(usuarios).where(eq(usuarios.login, login));
  const hash = usuario?.senhaHash ?? (await (hashFalso ??= gerarHash("login inexistente")));
  const confere = await conferirSenha(senha, hash);
  if (!usuario || !confere) return { ok: false, motivo: "credenciais" };

  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(agora.getTime() + DIAS_DE_SESSAO * 24 * 60 * 60 * 1000);
  await db().batch([
    db().delete(tentativasLogin).where(eq(tentativasLogin.chave, chave)),
    db().delete(sessoes).where(lt(sessoes.expiraEm, agora)),
    db().insert(sessoes).values({ tokenHash: hashDoToken(token), usuarioId: usuario.id, expiraEm }),
  ]);
  return { ok: true, token, expiraEm };
}

export async function usuarioDoToken(token: string, agora = new Date()): Promise<Usuario | null> {
  const [usuario] = await db()
    .select({ id: usuarios.id, nome: usuarios.nome })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(and(eq(sessoes.tokenHash, hashDoToken(token)), gt(sessoes.expiraEm, agora)));
  return usuario ?? null;
}

export async function encerrarSessao(token: string): Promise<void> {
  await db().delete(sessoes).where(eq(sessoes.tokenHash, hashDoToken(token)));
}

/** Cria o usuário ou, se o login já existe, troca a senha e encerra as sessões. */
export async function salvarUsuario(nome: string, loginDigitado: string, senha: string) {
  const login = loginDigitado.trim().toLowerCase();
  const senhaHash = await gerarHash(senha);
  const [existente] = await db().select().from(usuarios).where(eq(usuarios.login, login));

  if (existente) {
    await db().batch([
      db().update(usuarios).set({ nome, senhaHash }).where(eq(usuarios.id, existente.id)),
      db().delete(sessoes).where(eq(sessoes.usuarioId, existente.id)),
    ]);
    return "atualizado" as const;
  }
  await db().insert(usuarios).values({ nome, login, senhaHash });
  return "criado" as const;
}
