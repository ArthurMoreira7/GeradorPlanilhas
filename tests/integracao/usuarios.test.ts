import { beforeEach, expect, it } from "vitest";
import { db } from "@/db";
import { lancamentos, sessoes, usuarios } from "@/db/schema";
import { regrasCadastro } from "@/lib/usuario";
import { entrar, usuarioDoToken } from "@/server/auth";
import { criar, listar } from "@/server/lancamentos";
import { cadastrarUsuario, listarUsuarios, removerUsuario, trocarSenha } from "@/server/usuarios";

beforeEach(async () => {
  await db().delete(lancamentos);
  await db().delete(sessoes);
  await db().delete(usuarios);
});

async function entrarComo(login: string, senha: string, ip = "1.1.1.1") {
  const r = await entrar(login, senha, ip);
  if (!r.ok) throw new Error(`deveria entrar como ${login}`);
  return r.token;
}

it("cadastra, e não troca a senha de um login que já existe", async () => {
  expect(await cadastrarUsuario("João", "joao", "senha-do-joao")).toBe("criado");
  expect(await cadastrarUsuario("Outro", "joao", "senha-de-outro")).toBe("login-existe");
  expect((await entrar("joao", "senha-de-outro", "1.1.1.1")).ok).toBe(false);
  expect((await listarUsuarios()).map((u) => u.nome)).toEqual(["João"]);
}, 20_000);

it("as regras do formulário normalizam o login e conferem a senha repetida", () => {
  const ok = regrasCadastro.safeParse({ nome: " Ana ", login: " Ana.Souza ", senha: "12345678", confirmacao: "12345678" });
  expect(ok.success && ok.data).toMatchObject({ nome: "Ana", login: "ana.souza" });
  expect(regrasCadastro.safeParse({ nome: "Ana", login: "ana souza", senha: "12345678", confirmacao: "12345678" }).success).toBe(false);
  expect(regrasCadastro.safeParse({ nome: "Ana", login: "ana", senha: "1234567", confirmacao: "1234567" }).success).toBe(false);
  const diferente = regrasCadastro.safeParse({ nome: "Ana", login: "ana", senha: "12345678", confirmacao: "87654321" });
  expect(diferente.error?.issues[0]?.path).toEqual(["confirmacao"]);
});

it("trocar a senha pede a atual, mantém esta sessão e derruba as outras", async () => {
  await cadastrarUsuario("Ana", "ana", "senha-antiga");
  const aqui = await entrarComo("ana", "senha-antiga");
  const celular = await entrarComo("ana", "senha-antiga", "2.2.2.2");
  const ana = (await usuarioDoToken(aqui))!;

  expect(await trocarSenha(ana.id, "errada", "senha-nova-1", aqui)).toBe("senha-errada");
  expect(await trocarSenha(ana.id, "senha-antiga", "senha-nova-1", aqui)).toBe("trocada");
  expect(await usuarioDoToken(aqui)).not.toBeNull();
  expect(await usuarioDoToken(celular)).toBeNull();
  expect((await entrar("ana", "senha-nova-1", "3.3.3.3")).ok).toBe(true);
}, 20_000);

it("remover tira o acesso na hora, mas guarda os lançamentos e não remove a si mesmo", async () => {
  await cadastrarUsuario("Ana", "ana", "senha-da-ana");
  await cadastrarUsuario("Bia", "bia", "senha-da-bia");
  const ana = (await usuarioDoToken(await entrarComo("ana", "senha-da-ana")))!;
  const tokenBia = await entrarComo("bia", "senha-da-bia");
  const bia = (await usuarioDoToken(tokenBia))!;
  await criar({ data: "2026-12-10", descricao: "Lavagem", valorCentavos: 5000, tipo: "receita", pagamento: "pix" }, bia.id);

  expect(await removerUsuario(ana.id, ana.id)).toBe("proprio");
  expect(await removerUsuario(bia.id, ana.id)).toBe("removido");
  expect(await usuarioDoToken(tokenBia)).toBeNull();
  expect(await listar({ tipo: "mes", ano: 2026, mes: 12 })).toHaveLength(1);
  expect(await removerUsuario(bia.id, ana.id)).toBe("nao-existe");
}, 20_000);
