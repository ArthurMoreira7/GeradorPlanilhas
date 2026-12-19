import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { lancamentos, usuarios } from "@/db/schema";
import type { DadosLancamento } from "@/lib/lancamento";
import type { Periodo } from "@/lib/periodo";
import { gerarPlanilha } from "@/server/gerar-planilha";
import { atualizar, criar, excluir, importar, listar, resumir, sugestoes } from "@/server/lancamentos";
import { lerPlanilha } from "@/server/ler-planilha";

const dezembro: Periodo = { tipo: "mes", ano: 2026, mes: 12 };
const ano: Periodo = { tipo: "ano", ano: 2026 };
const base: DadosLancamento = {
  data: "2026-12-10", descricao: "Troca de óleo", valorCentavos: 18050, tipo: "receita", pagamento: "pix",
};
let usuarioId: number;

const lerBuffer = (b: Buffer) => lerPlanilha(new Uint8Array(b).buffer);

beforeEach(async () => {
  await db().delete(lancamentos);
  await db().delete(usuarios);
  const [u] = await db().insert(usuarios).values({ nome: "T", login: "t", senhaHash: "x" }).returning();
  usuarioId = u!.id;
});

describe("lançamentos", () => {
  it("separa o resultado do mês do saldo acumulado", async () => {
    await criar({ ...base, data: "2026-11-30", valorCentavos: 100000 }, usuarioId);
    await criar(base, usuarioId);
    await criar({ ...base, tipo: "despesa", valorCentavos: 20000 }, usuarioId);
    await criar({ ...base, data: "2027-01-01", valorCentavos: 999 }, usuarioId);
    expect(await resumir(dezembro)).toEqual({ receitas: 18050, despesas: 20000, resultado: -1950, caixa: 98050 });
    expect(await listar(dezembro)).toHaveLength(2);
  });

  it("filtra e busca sem depender de acento", async () => {
    await criar(base, usuarioId);
    await criar({ ...base, descricao: "Lavagem", pagamento: "dinheiro" }, usuarioId);
    const achados = await listar(dezembro, { busca: "OLEO" });
    expect(achados.map((l) => l.descricao)).toEqual(["Troca de óleo"]);
    expect(await listar(dezembro, { pagamento: "dinheiro" })).toHaveLength(1);
    expect(await listar(dezembro, { tipo: "despesa" })).toHaveLength(0);
    expect((await sugestoes()).sort()).toEqual(["Lavagem", "Troca de óleo"]);
  });

  it("edita, exclui e avisa quando já não existe", async () => {
    await criar(base, usuarioId);
    const [l] = await listar(dezembro);
    expect(await atualizar(l!.id, { ...base, valorCentavos: 1 })).toBe(true);
    expect((await listar(dezembro))[0]?.valorCentavos).toBe(1);
    await excluir(l!.id);
    expect(await atualizar(l!.id, base)).toBe(false);
  });

  it("o banco recusa valor zero mesmo sem passar pela validação", async () => {
    await expect(criar({ ...base, valorCentavos: 0 }, usuarioId)).rejects.toThrow();
  });
});

describe("planilha", () => {
  it("importa o arquivo do sistema antigo, sem duplicar na segunda vez", async () => {
    const leitura = await lerBuffer(await readFile("tests/fixtures/planilha-sistema-antigo.xlsx"));
    if (!leitura.ok) throw new Error(leitura.erro);
    expect(leitura.ignoradas).toEqual([{ aba: "Financeiro", linha: 6, motivo: "Digite um valor como 150,00." }]);
    expect(await importar(leitura.dados, usuarioId)).toEqual({ importados: 4, repetidos: 0 });
    expect(await importar(leitura.dados, usuarioId)).toEqual({ importados: 0, repetidos: 4 });
    // Receitas: 2 x 180,50 + 0,30. Despesas: 1.234,56.
    expect(await resumir(ano)).toEqual({ receitas: 36130, despesas: 123456, resultado: -87326, caixa: -87326 });
  });

  it("exporta datas e números de verdade, com totais corretos", async () => {
    await criar({ ...base, data: "2025-12-31", valorCentavos: 5000 }, usuarioId);
    await criar({ ...base, descricao: "=1+1" }, usuarioId);
    await criar({ ...base, data: "2026-01-02", tipo: "despesa", pagamento: "cartao", valorCentavos: 10 }, usuarioId);
    const livro = new ExcelJS.Workbook();
    await livro.xlsx.load(await gerarPlanilha(ano, await listar(ano), await resumir(ano)));

    // Uma aba por mês com movimento, na ordem do ano.
    expect(livro.worksheets.map((f) => f.name)).toEqual(["Resumo", "Janeiro", "Dezembro"]);
    const janeiro = livro.getWorksheet("Janeiro")!;
    expect(janeiro.getCell("A2").value).toEqual(new Date("2026-01-02T00:00:00Z"));
    const dezembro = livro.getWorksheet("Dezembro")!;
    expect(dezembro.getCell("C2").value).toBe(180.5);
    expect(dezembro.getCell("B2").type).toBe(ExcelJS.ValueType.String); // texto, não fórmula

    const valor = (f: ExcelJS.Worksheet, c: string) => f.getCell(c).result ?? f.getCell(c).value;
    // Saldo anterior, receitas, despesas, resultado e saldo de cada mês, encadeados.
    expect(["H2", "H3", "H4", "H5", "H6"].map((c) => valor(janeiro, c))).toEqual([50, 0, 0.1, -0.1, 49.9]);
    expect(["H2", "H3", "H4", "H5", "H6"].map((c) => valor(dezembro, c))).toEqual([49.9, 180.5, 0, 180.5, 230.4]);
    expect(dezembro.getCell("H2").formula).toBe("'Janeiro'!H6");

    const resumo = livro.getWorksheet("Resumo")!;
    expect(["B4", "B5", "B6", "B7", "B8"].map((c) => valor(resumo, c))).toEqual([50, 180.5, 0.1, 180.4, 230.4]);
    // Na tabela mês a mês, um mês sem movimento repete o saldo do anterior.
    const linhaDoMes = (nome: string) => {
      let achada: ExcelJS.Row | undefined;
      resumo.eachRow((r) => {
        const texto = r.getCell(1).text;
        if (texto === nome) achada = r;
      });
      return [2, 3, 4, 5].map((c) => valor(resumo, achada!.getCell(c).address));
    };
    expect(linhaDoMes("Janeiro")).toEqual([0, 0.1, -0.1, 49.9]);
    expect(linhaDoMes("Junho")).toEqual([0, 0, 0, 49.9]);
    expect(linhaDoMes("Dezembro")).toEqual([180.5, 0, 180.5, 230.4]);
  });

  it("a planilha do mês tem o Resumo e a aba do mês", async () => {
    await criar(base, usuarioId);
    const livro = new ExcelJS.Workbook();
    await livro.xlsx.load(await gerarPlanilha(dezembro, await listar(dezembro), await resumir(dezembro)));
    expect(livro.worksheets.map((f) => f.name)).toEqual(["Resumo", "Dezembro"]);
  });

  it("a planilha do ano volta inteira, lendo todas as abas", async () => {
    await criar(base, usuarioId);
    await criar({ ...base, data: "2026-03-05" }, usuarioId);
    await criar({ ...base, data: "2026-07-20", tipo: "despesa" }, usuarioId);
    const leitura = await lerPlanilha(await gerarPlanilha(ano, await listar(ano), await resumir(ano)));
    if (!leitura.ok) throw new Error(leitura.erro);
    expect(leitura.ignoradas).toEqual([]);
    expect(leitura.dados.map((d) => d.data)).toEqual(["2026-03-05", "2026-07-20", "2026-12-10"]);
  });

  it("o que sai pode voltar, mesmo com mais de 100 linhas", async () => {
    const muitos = Array.from({ length: 250 }, (_, i) => ({ ...base, valorCentavos: i + 1 }));
    await importar(muitos, usuarioId);
    const leitura = await lerPlanilha(await gerarPlanilha(dezembro, await listar(dezembro), await resumir(dezembro)));
    if (!leitura.ok) throw new Error(leitura.erro);
    expect(await importar(leitura.dados, usuarioId)).toEqual({ importados: 0, repetidos: 250 });
  });

  it("recusa arquivos que não são planilha", async () => {
    expect((await lerBuffer(Buffer.from("oi"))).ok).toBe(false);
  });
});
