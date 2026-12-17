import ExcelJS from "exceljs";
import { NOME_PAGAMENTO, NOME_TIPO, PAGAMENTOS, type Lancamento, type Tipo } from "@/lib/lancamento";
import { MESES, nomeDoPeriodo, type Periodo } from "@/lib/periodo";
import type { Resumo } from "./lancamentos";

const MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
const AZUL = "FF12388F";
const ABA = "Lançamentos";

type Filtro = (l: Lancamento) => boolean;

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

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

/** Uma tabela limpa, com datas e números de verdade. */
function abaLancamentos(folha: ExcelJS.Worksheet, lista: Lancamento[]) {
  folha.columns = [
    { header: "Data", width: 13, style: { numFmt: "dd/mm/yyyy", alignment: { horizontal: "left" } } },
    { header: "Descrição", width: 42 },
    { header: "Valor", width: 17, style: { numFmt: MOEDA } },
    { header: "Categoria", width: 14 },
    { header: "Pagamento", width: 14 },
  ];
  pintarCabecalho(folha.getRow(1), [3]);
  for (const l of lista.toSorted((a, b) => a.data.localeCompare(b.data))) {
    folha.addRow([
      new Date(`${l.data}T00:00:00Z`),
      l.descricao,
      l.valorCentavos / 100,
      NOME_TIPO[l.tipo],
      NOME_PAGAMENTO[l.pagamento],
    ]);
  }
  folha.autoFilter = { from: "A1", to: `E${lista.length + 1}` };
  folha.pageSetup = { fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:1" };
}

/** Totais em fórmulas, para acompanharem correções feitas no Excel. */
function abaResumo(folha: ExcelJS.Worksheet, periodo: Periodo, lista: Lancamento[], resumo: Resumo) {
  const ultima = Math.max(2, lista.length + 1);
  const faixa = (coluna: string) => `'${ABA}'!$${coluna}$2:$${coluna}$${ultima}`;

  // O Excel recalcula a fórmula; o resultado já calculado serve para quem abre
  // no celular ou em uma pré-visualização.
  const somaSe = (tipo: Tipo, filtro: Filtro = () => true, criterios = "") => ({
    formula: `SUMIFS(${faixa("C")},${faixa("D")},"${NOME_TIPO[tipo]}"${criterios})`,
    result:
      lista.filter((l) => l.tipo === tipo && filtro(l)).reduce((t, l) => t + l.valorCentavos, 0) / 100,
  });

  folha.columns = [{ width: 30 }, { width: 18 }, { width: 18 }, { width: 18 }];
  folha.addRow(["Uniautos"]).font = { bold: true, size: 20, color: { argb: AZUL } };
  folha.addRow([`Movimento de ${nomeDoPeriodo(periodo)}`]);
  folha.addRow([]);
  folha.addRow(["Saldo anterior", (resumo.caixa - resumo.resultado) / 100]);
  folha.addRow(["Receitas", somaSe("receita")]);
  folha.addRow(["Despesas", somaSe("despesa")]);
  folha.addRow(["Resultado do período", { formula: "B5-B6", result: resumo.resultado / 100 }]);
  folha.addRow(["Saldo em caixa", { formula: "B4+B7", result: resumo.caixa / 100 }]).font = { bold: true };

  const tabela = (titulo: string, itens: { nome: string; filtro: Filtro; criterios: string }[]) => {
    folha.addRow([]);
    pintarCabecalho(folha.addRow([titulo, "Receitas", "Despesas", "Resultado"]), [2, 3, 4]);
    for (const { nome, filtro, criterios } of itens) {
      const receita = somaSe("receita", filtro, criterios);
      const despesa = somaSe("despesa", filtro, criterios);
      const n = folha.rowCount + 1;
      const result = Math.round((receita.result - despesa.result) * 100) / 100;
      folha.addRow([nome, receita, despesa, { formula: `B${n}-C${n}`, result }]);
    }
  };

  tabela(
    "Forma de pagamento",
    PAGAMENTOS.map((p) => ({
      nome: NOME_PAGAMENTO[p],
      filtro: (l) => l.pagamento === p,
      criterios: `,${faixa("E")},"${NOME_PAGAMENTO[p]}"`,
    })),
  );
  if (periodo.tipo === "ano") {
    const { ano } = periodo;
    tabela(
      "Mês",
      MESES.map((nome, i) => ({
        nome: maiuscula(nome),
        filtro: (l) => Number(l.data.slice(5, 7)) === i + 1,
        criterios:
          `,${faixa("A")},">="&DATE(${ano},${i + 1},1)` + `,${faixa("A")},"<"&DATE(${ano},${i + 2},1)`,
      })),
    );
  }
  for (const coluna of [2, 3, 4]) folha.getColumn(coluna).numFmt = MOEDA;
}

export async function gerarPlanilha(
  periodo: Periodo,
  lista: Lancamento[],
  resumo: Resumo,
): Promise<ArrayBuffer> {
  const livro = new ExcelJS.Workbook();
  livro.creator = "Uniautos";
  const folhaResumo = livro.addWorksheet("Resumo", { views: [{ showGridLines: false }] });
  const folhaLancamentos = livro.addWorksheet(ABA, { views: [{ state: "frozen", ySplit: 1 }] });
  abaLancamentos(folhaLancamentos, lista);
  abaResumo(folhaResumo, periodo, lista, resumo);
  return livro.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}
