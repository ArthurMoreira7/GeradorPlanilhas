import ExcelJS from "exceljs";
import { NOME_PAGAMENTO, NOME_TIPO, PAGAMENTOS, type Lancamento, type Tipo } from "@/lib/lancamento";
import { MESES, nomeDoPeriodo, type Periodo } from "@/lib/periodo";
import type { Resumo } from "./lancamentos";

const MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const AZUL = "FF12388F";

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const centavosParaReais = (c: number) => c / 100;
const somar = (lista: Lancamento[], tipo: Tipo) =>
  lista.filter((l) => l.tipo === tipo).reduce((t, l) => t + l.valorCentavos, 0);

/** Fórmula com o resultado já calculado, para quem abre no celular ou numa pré-visualização. */
type Formula = { formula: string; result: number };
const formula = (texto: string, centavos: number): Formula => ({ formula: texto, result: centavosParaReais(centavos) });

/** Uma aba por mês: o nome, a faixa de dados e os totais que ela já calcula. */
type AbaDoMes = {
  nome: string;
  mes: number;
  lista: Lancamento[];
  /** Saldo em caixa antes do primeiro dia do mês, em centavos. */
  saldoAnterior: number;
};

// Onde ficam os totais de cada aba de mês (coluna H).
const CELULA = { saldoAnterior: "H2", receitas: "H3", despesas: "H4", resultado: "H5", saldo: "H6" };

const ref = (aba: string, celula: string) => `'${aba}'!${celula}`;

function pintarCabecalho(linha: ExcelJS.Row, colunasDeValor: number[]) {
  linha.height = 22;
  linha.eachCell((celula, coluna) => {
    celula.font = { bold: true, color: { argb: "FFFFFFFF" } };
    celula.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    celula.alignment = {
      vertical: "middle",
      horizontal: colunasDeValor.includes(coluna) ? "right" : "left",
    };
  });
}

/**
 * Os lançamentos do mês numa tabela limpa (colunas A a E, com datas e números de
 * verdade) e, ao lado, os totais do mês em fórmulas. A tabela começa na linha 1
 * para a planilha poder ser importada de volta.
 */
function preencherMes(folha: ExcelJS.Worksheet, aba: AbaDoMes, abaAnterior: AbaDoMes | undefined) {
  folha.columns = [
    { header: "Data", width: 13, style: { numFmt: "dd/mm/yyyy", alignment: { horizontal: "left" } } },
    { header: "Descrição", width: 42 },
    { header: "Valor", width: 17, style: { numFmt: MOEDA } },
    { header: "Categoria", width: 14 },
    { header: "Pagamento", width: 14 },
    { width: 3 },
    { header: "Totais do mês", width: 20 },
    // Cabeçalho em branco de propósito: "Valor" aqui confundiria a importação com a coluna C.
    { header: " ", width: 18, style: { numFmt: MOEDA } },
  ];
  for (const l of aba.lista.toSorted((a, b) => a.data.localeCompare(b.data))) {
    folha.addRow([
      new Date(`${l.data}T00:00:00Z`),
      l.descricao,
      centavosParaReais(l.valorCentavos),
      NOME_TIPO[l.tipo],
      NOME_PAGAMENTO[l.pagamento],
    ]);
  }
  const ultima = Math.max(2, aba.lista.length + 1);
  // A coluna F fica vazia: é só um respiro entre a tabela e os totais.
  pintarCabecalho(folha.getRow(1), [3, 8]);

  const receitas = somar(aba.lista, "receita");
  const despesas = somar(aba.lista, "despesa");
  const somaSe = (tipo: Tipo, centavos: number) =>
    formula(`SUMIFS($C$2:$C$${ultima},$D$2:$D$${ultima},"${NOME_TIPO[tipo]}")`, centavos);

  const totais: [string, number | Formula][] = [
    [
      "Saldo anterior",
      // No arquivo do ano, o mês puxa o saldo do mês anterior: corrigir um mês corrige os seguintes.
      abaAnterior
        ? formula(ref(abaAnterior.nome, CELULA.saldo), aba.saldoAnterior)
        : centavosParaReais(aba.saldoAnterior),
    ],
    ["Receitas", somaSe("receita", receitas)],
    ["Despesas", somaSe("despesa", despesas)],
    ["Resultado do mês", formula(`${CELULA.receitas}-${CELULA.despesas}`, receitas - despesas)],
    ["Saldo em caixa", formula(`${CELULA.saldoAnterior}+${CELULA.resultado}`, aba.saldoAnterior + receitas - despesas)],
  ];
  totais.forEach(([rotulo, valor], i) => {
    const linha = folha.getRow(i + 2);
    linha.getCell(7).value = rotulo;
    linha.getCell(8).value = valor;
  });
  folha.getCell(CELULA.saldo).font = { bold: true };
  folha.getCell("G6").font = { bold: true };

  folha.autoFilter = { from: "A1", to: `E${aba.lista.length + 1}` };
  folha.pageSetup = { fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:1" };
}

/** Totais do período em fórmulas que somam as abas dos meses. */
function preencherResumo(folha: ExcelJS.Worksheet, periodo: Periodo, abas: AbaDoMes[], resumo: Resumo) {
  const somaDasAbas = (celula: string, centavos: number) =>
    abas.length ? formula(abas.map((a) => ref(a.nome, celula)).join("+"), centavos) : centavosParaReais(centavos);

  folha.columns = [{ width: 30 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }];
  folha.addRow(["Uniautos"]).font = { bold: true, size: 20, color: { argb: AZUL } };
  folha.addRow([`Movimento de ${nomeDoPeriodo(periodo)}`]);
  folha.addRow([]);
  folha.addRow([
    "Saldo anterior",
    abas[0]
      ? formula(ref(abas[0].nome, CELULA.saldoAnterior), resumo.caixa - resumo.resultado)
      : centavosParaReais(resumo.caixa - resumo.resultado),
  ]);
  folha.addRow(["Receitas", somaDasAbas(CELULA.receitas, resumo.receitas)]);
  folha.addRow(["Despesas", somaDasAbas(CELULA.despesas, resumo.despesas)]);
  folha.addRow(["Resultado do período", formula("B5-B6", resumo.resultado)]);
  folha.addRow(["Saldo em caixa", formula("B4+B7", resumo.caixa)]).font = { bold: true };

  // Forma de pagamento: a mesma conta em cada aba de mês, somada.
  folha.addRow([]);
  pintarCabecalho(folha.addRow(["Forma de pagamento", "Receitas", "Despesas", "Resultado"]), [2, 3, 4]);
  for (const p of PAGAMENTOS) {
    const doPagamento = abas.flatMap((a) => a.lista).filter((l) => l.pagamento === p);
    const receitas = somar(doPagamento, "receita");
    const despesas = somar(doPagamento, "despesa");
    const somaSe = (tipo: Tipo, centavos: number) => {
      if (!abas.length) return 0;
      const partes = abas.map((a) => {
        const n = Math.max(2, a.lista.length + 1);
        const faixa = (coluna: string) => `'${a.nome}'!$${coluna}$2:$${coluna}$${n}`;
        return `SUMIFS(${faixa("C")},${faixa("D")},"${NOME_TIPO[tipo]}",${faixa("E")},"${NOME_PAGAMENTO[p]}")`;
      });
      return formula(partes.join("+"), centavos);
    };
    const n = folha.rowCount + 1;
    folha.addRow([
      NOME_PAGAMENTO[p],
      somaSe("receita", receitas),
      somaSe("despesa", despesas),
      formula(`B${n}-C${n}`, receitas - despesas),
    ]);
  }

  // No ano, uma linha por mês, com o saldo de cada um. Meses sem movimento ficam zerados.
  if (periodo.tipo === "ano") {
    folha.addRow([]);
    pintarCabecalho(
      folha.addRow(["Mês", "Receitas", "Despesas", "Resultado", "Saldo em caixa"]),
      [2, 3, 4, 5],
    );
    let saldo = resumo.caixa - resumo.resultado;
    MESES.forEach((nome, i) => {
      const n = folha.rowCount + 1;
      const anterior = i === 0 ? "B4" : `E${n - 1}`;
      const aba = abas.find((a) => a.mes === i + 1);
      if (!aba) {
        folha.addRow([maiuscula(nome), 0, 0, 0, formula(anterior, saldo)]);
        return;
      }
      const receitas = somar(aba.lista, "receita");
      const despesas = somar(aba.lista, "despesa");
      saldo += receitas - despesas;
      const linha = folha.addRow([
        maiuscula(nome),
        formula(ref(aba.nome, CELULA.receitas), receitas),
        formula(ref(aba.nome, CELULA.despesas), despesas),
        formula(`B${n}-C${n}`, receitas - despesas),
        formula(`${anterior}+D${n}`, saldo),
      ]);
      // O nome do mês leva até a aba dele.
      linha.getCell(1).value = { text: maiuscula(nome), hyperlink: `#'${aba.nome}'!A1` };
      linha.getCell(1).font = { color: { argb: AZUL }, underline: true };
    });
  }
  for (const coluna of [2, 3, 4, 5]) folha.getColumn(coluna).numFmt = MOEDA;
}

/**
 * Mês: uma aba Resumo e uma aba do mês. Ano: uma aba Resumo, com o ano mês a mês,
 * e uma aba para cada mês que teve lançamentos.
 */
export async function gerarPlanilha(
  periodo: Periodo,
  lista: Lancamento[],
  resumo: Resumo,
): Promise<ArrayBuffer> {
  const meses = periodo.tipo === "ano" ? MESES.map((_, i) => i + 1) : [periodo.mes];
  const abas: AbaDoMes[] = [];
  let saldo = resumo.caixa - resumo.resultado;
  for (const mes of meses) {
    const doMes = lista.filter((l) => Number(l.data.slice(5, 7)) === mes);
    // No ano, mês vazio não vira aba; no mês, a aba existe mesmo vazia.
    if (periodo.tipo === "ano" && doMes.length === 0) continue;
    abas.push({ nome: maiuscula(MESES[mes - 1]!), mes, lista: doMes, saldoAnterior: saldo });
    saldo += somar(doMes, "receita") - somar(doMes, "despesa");
  }

  const livro = new ExcelJS.Workbook();
  livro.creator = "Uniautos";
  const folhaResumo = livro.addWorksheet("Resumo", { views: [{ showGridLines: false }] });
  abas.forEach((aba, i) => {
    const folha = livro.addWorksheet(aba.nome, { views: [{ state: "frozen", ySplit: 1 }] });
    preencherMes(folha, aba, abas[i - 1]);
  });
  preencherResumo(folhaResumo, periodo, abas, resumo);
  return livro.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}
