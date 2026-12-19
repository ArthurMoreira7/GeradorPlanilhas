"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { errosPorCampo, regrasLancamento, type ErrosLancamento } from "@/lib/lancamento";
import { avisosPorCampo, regrasCadastro, regrasTrocaDeSenha } from "@/lib/usuario";
import { entrar } from "@/server/auth";
import { atualizar, criar, excluir, importar } from "@/server/lancamentos";
import { lerPlanilha, type LinhaIgnorada } from "@/server/ler-planilha";
import { encerrarSessaoAtual, exigirUsuario, gravarCookie, tokenAtual } from "@/server/sessao";
import { cadastrarUsuario, removerUsuario, trocarSenha } from "@/server/usuarios";

// Server Actions são endereços públicos: cada uma confere a sessão e valida o
// que recebeu, sem confiar no que a tela já conferiu.

export type EstadoLogin = { erro: string; login: string } | null;

export async function acaoEntrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const login = String(form.get("login") ?? "").slice(0, 100);
  const senha = String(form.get("senha") ?? "").slice(0, 200);
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  const resultado = await entrar(login, senha, ip);
  if (!resultado.ok) {
    const erro =
      resultado.motivo === "bloqueado"
        ? "Foram muitas tentativas. Espere 15 minutos e tente de novo."
        : "Login ou senha incorretos.";
    return { erro, login };
  }
  await gravarCookie(resultado.token, resultado.expiraEm);
  redirect("/");
}

export async function acaoSair() {
  await encerrarSessaoAtual();
  redirect("/entrar");
}

export type ResultadoSalvar =
  | { ok: true; valorCentavos: number }
  | { ok: false; erros: ErrosLancamento; mensagem?: string };

const regraId = z.uuid();

/** Cria quando id é null; senão, altera o lançamento existente. */
export async function acaoSalvar(id: string | null, campos: unknown): Promise<ResultadoSalvar> {
  const usuario = await exigirUsuario();
  const lido = regrasLancamento.safeParse(campos);
  if (!lido.success) return { ok: false, erros: errosPorCampo(lido.error) };

  if (id === null) {
    await criar(lido.data, usuario.id);
  } else if (!regraId.safeParse(id).success || !(await atualizar(id, lido.data))) {
    return { ok: false, erros: {}, mensagem: "Este lançamento já tinha sido excluído." };
  }
  revalidatePath("/");
  return { ok: true, valorCentavos: lido.data.valorCentavos };
}

export async function acaoExcluir(id: string): Promise<void> {
  await exigirUsuario();
  await excluir(regraId.parse(id));
  revalidatePath("/");
}

export type ResultadoImportar =
  | { ok: true; importados: number; repetidos: number; ignoradas: LinhaIgnorada[] }
  | { ok: false; erro: string };

export async function acaoImportar(form: FormData): Promise<ResultadoImportar> {
  const usuario = await exigirUsuario();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { ok: false, erro: "Escolha uma planilha .xlsx." };
  }
  const leitura = await lerPlanilha(await arquivo.arrayBuffer());
  if (!leitura.ok) return leitura;

  const resultado = await importar(leitura.dados, usuario.id);
  revalidatePath("/");
  return { ok: true, ...resultado, ignoradas: leitura.ignoradas };
}

// Usuários ------------------------------------------------------------------

export type EstadoFormulario =
  | { ok: true; mensagem: string }
  | { ok: false; avisos: Record<string, string>; campos: Record<string, string> }
  | null;

/** Devolve o que foi digitado (menos senhas), para o formulário não se apagar no erro. */
const camposDigitados = (form: FormData, nomes: string[]) =>
  Object.fromEntries(nomes.map((n) => [n, String(form.get(n) ?? "").slice(0, 200)]));

export async function acaoCadastrarUsuario(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  await exigirUsuario();
  const campos = camposDigitados(form, ["nome", "login"]);
  const lido = regrasCadastro.safeParse({
    ...campos,
    senha: String(form.get("senha") ?? ""),
    confirmacao: String(form.get("confirmacao") ?? ""),
  });
  if (!lido.success) return { ok: false, avisos: avisosPorCampo(lido.error), campos };

  const { nome, login, senha } = lido.data;
  if ((await cadastrarUsuario(nome, login, senha)) === "login-existe") {
    return { ok: false, avisos: { login: "Esse login já está em uso. Escolha outro." }, campos };
  }
  revalidatePath("/usuarios");
  return { ok: true, mensagem: `${nome} pode entrar com o login ${login}.` };
}

export async function acaoTrocarSenha(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const lido = regrasTrocaDeSenha.safeParse({
    atual: String(form.get("atual") ?? ""),
    senha: String(form.get("senha") ?? ""),
    confirmacao: String(form.get("confirmacao") ?? ""),
  });
  if (!lido.success) return { ok: false, avisos: avisosPorCampo(lido.error), campos: {} };

  const resultado = await trocarSenha(usuario.id, lido.data.atual, lido.data.senha, await tokenAtual());
  if (resultado === "senha-errada") {
    return { ok: false, avisos: { atual: "Essa não é a sua senha atual." }, campos: {} };
  }
  return { ok: true, mensagem: "Senha trocada. Os outros aparelhos vão pedir a senha nova." };
}

export async function acaoRemoverUsuario(id: number): Promise<{ ok: boolean; mensagem: string }> {
  const usuario = await exigirUsuario();
  const alvo = z.number().int().positive().parse(id);
  const resultado = await removerUsuario(alvo, usuario.id);
  revalidatePath("/usuarios");
  if (resultado === "proprio") return { ok: false, mensagem: "Você não pode remover o seu próprio acesso." };
  return { ok: true, mensagem: resultado === "removido" ? "Acesso removido." : "Essa pessoa já tinha sido removida." };
}
