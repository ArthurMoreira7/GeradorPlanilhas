import { randomUUID } from "node:crypto";
import { and, between, desc, eq, lte, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { lancamentos } from "@/db/schema";
import type { DadosLancamento, Lancamento, Pagamento, Tipo } from "@/lib/lancamento";
import { limites, type Periodo } from "@/lib/periodo";

export type Filtros = { tipo?: Tipo; pagamento?: Pagamento; busca?: string };

export type Resumo = {
  receitas: number;
  despesas: number;
  /** Receitas menos despesas, só do período. */
  resultado: number;
  /** Tudo que entrou menos tudo que saiu, do início até o fim do período. */
  caixa: number;
};

const colunas = {
  id: lancamentos.id,
  data: lancamentos.data,
  descricao: lancamentos.descricao,
  valorCentavos: lancamentos.valorCentavos,
  tipo: lancamentos.tipo,
  pagamento: lancamentos.pagamento,
};

const semAcento = (texto: string) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export async function listar(periodo: Periodo, filtros: Filtros = {}): Promise<Lancamento[]> {
  const { inicio, fim } = limites(periodo);
  const linhas = await db()
    .select(colunas)
    .from(lancamentos)
    .where(
      and(
        between(lancamentos.data, inicio, fim),
        filtros.tipo && eq(lancamentos.tipo, filtros.tipo),
        filtros.pagamento && eq(lancamentos.pagamento, filtros.pagamento),
      ),
    )
    .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm), desc(lancamentos.id));

  // O LIKE do SQLite não ignora acentos; "oleo" precisa achar "Troca de óleo".
  const busca = semAcento(filtros.busca?.trim() ?? "");
  return busca ? linhas.filter((l) => semAcento(l.descricao).includes(busca)) : linhas;
}

export async function resumir(periodo: Periodo): Promise<Resumo> {
  const { inicio, fim } = limites(periodo);
  const soma = (tipo: Tipo) =>
    sql<number>`coalesce(sum(case when ${lancamentos.tipo} = ${tipo} and ${lancamentos.data} >= ${inicio} then ${lancamentos.valorCentavos} end), 0)`;

  const [linha] = await db()
    .select({
      receitas: soma("receita"),
      despesas: soma("despesa"),
      caixa: sql<number>`coalesce(sum(case when ${lancamentos.tipo} = 'receita' then ${lancamentos.valorCentavos} else -${lancamentos.valorCentavos} end), 0)`,
    })
    .from(lancamentos)
    .where(lte(lancamentos.data, fim));

  const { receitas, despesas, caixa } = linha ?? { receitas: 0, despesas: 0, caixa: 0 };
  return { receitas, despesas, resultado: receitas - despesas, caixa };
}

/** Descrições já usadas, das mais recentes para as mais antigas. */
export async function sugestoes(): Promise<string[]> {
  const linhas = await db()
    .select({ descricao: lancamentos.descricao })
    .from(lancamentos)
    .groupBy(lancamentos.descricao)
    .orderBy(desc(max(lancamentos.data)))
    .limit(200);
  return linhas.map((l) => l.descricao);
}

export async function criar(dados: DadosLancamento, usuarioId: number): Promise<void> {
  await db().insert(lancamentos).values({ id: randomUUID(), ...dados, criadoPor: usuarioId });
}

/** Devolve false se o lançamento não existe mais. */
export async function atualizar(id: string, dados: DadosLancamento): Promise<boolean> {
  const linhas = await db()
    .update(lancamentos)
    .set({ ...dados, atualizadoEm: new Date() })
    .where(eq(lancamentos.id, id))
    .returning({ id: lancamentos.id });
  return linhas.length > 0;
}

export async function excluir(id: string): Promise<void> {
  await db().delete(lancamentos).where(eq(lancamentos.id, id));
}

const chave = (d: DadosLancamento) =>
  JSON.stringify([d.data, d.descricao, d.valorCentavos, d.tipo, d.pagamento]);

/**
 * Grava só o que falta, para que importar a mesma planilha duas vezes não
 * duplique nada. Duas linhas iguais na planilha são dois serviços iguais no
 * mesmo dia: por isso comparamos quantidades, e não apenas existência.
 */
export async function importar(novos: DadosLancamento[], usuarioId: number) {
  const existentes = new Map<string, number>();
  for (const linha of await db().select(colunas).from(lancamentos)) {
    existentes.set(chave(linha), (existentes.get(chave(linha)) ?? 0) + 1);
  }

  const faltando = novos.filter((dados) => {
    const restantes = existentes.get(chave(dados)) ?? 0;
    if (restantes === 0) return true;
    existentes.set(chave(dados), restantes - 1);
    return false;
  });

  // O SQLite limita as variáveis por comando, então vai em blocos; o batch
  // garante que entram todos ou nenhum.
  const blocos = [];
  for (let i = 0; i < faltando.length; i += 100) {
    const valores = faltando
      .slice(i, i + 100)
      .map((dados) => ({ id: randomUUID(), ...dados, criadoPor: usuarioId }));
    blocos.push(db().insert(lancamentos).values(valores));
  }
  const [primeiro, ...resto] = blocos;
  if (primeiro) await db().batch([primeiro, ...resto]);

  return { importados: faltando.length, repetidos: novos.length - faltando.length };
}
