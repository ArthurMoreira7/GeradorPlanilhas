import { expect, it } from "vitest";
import { db } from "@/db";
import { sessoes, usuarios } from "@/db/schema";
import { encerrarSessao, entrar, salvarUsuario, usuarioDoToken } from "@/server/auth";

it("entra, reconhece a sessão e sai", async () => {
  await salvarUsuario("Maria", "Maria", "senha-correta");
  const r = await entrar(" MARIA ", "senha-correta", "1.1.1.1");
  if (!r.ok) throw new Error("deveria entrar");

  expect((await usuarioDoToken(r.token))?.nome).toBe("Maria");
  const [sessao] = await db().select().from(sessoes);
  expect(sessao?.tokenHash).not.toContain(r.token);
  const [usuario] = await db().select().from(usuarios);
  expect(usuario?.senhaHash).not.toContain("senha-correta");

  expect(await usuarioDoToken(r.token, new Date(r.expiraEm.getTime() + 1000))).toBeNull();
  await encerrarSessao(r.token);
  expect(await usuarioDoToken(r.token)).toBeNull();
});

it("trocar a senha derruba as sessões abertas", async () => {
  await salvarUsuario("Ana", "ana", "primeira-senha");
  const r = await entrar("ana", "primeira-senha", "1.1.1.1");
  if (!r.ok) throw new Error("deveria entrar");
  expect(await salvarUsuario("Ana", "ana", "segunda-senha")).toBe("atualizado");
  expect(await usuarioDoToken(r.token)).toBeNull();
  expect((await entrar("ana", "primeira-senha", "1.1.1.1")).ok).toBe(false);
});

it("bloqueia depois de 8 erros e libera após 15 minutos", async () => {
  await salvarUsuario("Bia", "bia", "senha-da-bia");
  const inicio = new Date("2026-12-17T12:00:00Z");
  for (let i = 0; i < 8; i++) {
    expect(await entrar("bia", "errada", "2.2.2.2", inicio)).toEqual({ ok: false, motivo: "credenciais" });
  }
  expect(await entrar("bia", "senha-da-bia", "2.2.2.2", inicio)).toEqual({ ok: false, motivo: "bloqueado" });
  expect((await entrar("bia", "senha-da-bia", "3.3.3.3", inicio)).ok).toBe(true);
  const depois = new Date("2026-12-17T12:16:00Z");
  expect((await entrar("bia", "senha-da-bia", "2.2.2.2", depois)).ok).toBe(true);
}, 20_000);
