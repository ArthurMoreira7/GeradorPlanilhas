"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { errosPorCampo, regrasLancamento, type ErrosLancamento } from "@/lib/lancamento";
import { entrar } from "@/server/auth";
import { atualizar, criar, excluir, importar } from "@/server/lancamentos";
import { lerPlanilha, type LinhaIgnorada } from "@/server/ler-planilha";
import { encerrarSessaoAtual, exigirUsuario, gravarCookie } from "@/server/sessao";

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
