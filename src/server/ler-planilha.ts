import ExcelJS from "exceljs";
import { PAGAMENTOS, regrasLancamento, TIPOS, type DadosLancamento } from "@/lib/lancamento";

export type LinhaIgnorada = { aba: string; linha: number; motivo: string };
export type Leitura =
  | { ok: true; dados: DadosLancamento[]; ignoradas: LinhaIgnorada[] }
  | { ok: false; erro: string };

const COLUNAS = ["data", "descricao", "valor", "categoria", "pagamento"] as const;

const simplificar = (texto: string) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

function conteudo(celula: ExcelJS.Cell): string | number | Date {
  // Em fórmulas interessa o resultado, não a conta.
  const valor = celula.result ?? celula.value;
  return typeof valor === "number" || valor instanceof Date ? valor : celula.text;
}

function lerData(valor: string | number | Date): string {
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? "" : valor.toISOString().slice(0, 10);
  }
  const texto = String(valor).trim();
  const [, dia, mes, ano] = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) ?? [];
  return dia && mes ? `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}` : texto;
}

/** Lê planilhas do sistema antigo e também as geradas por este sistema. */
export async function lerPlanilha(arquivo: ArrayBuffer): Promise<Leitura> {
  const livro = new ExcelJS.Workbook();
  try {
    await livro.xlsx.load(arquivo);
  } catch {
    return { ok: false, erro: "Não foi possível abrir o arquivo. Ele precisa ser uma planilha .xlsx." };
  }

  // A planilha do ano tem uma aba por mês: todas as abas com as colunas certas entram.
  const dados: DadosLancamento[] = [];
  const ignoradas: LinhaIgnorada[] = [];
  let achouAba = false;

  for (const folha of livro.worksheets) {
    const posicao = new Map<string, number>();
    folha.getRow(1).eachCell((celula, coluna) => {
      const nome = simplificar(celula.text);
      if (!posicao.has(nome)) posicao.set(nome, coluna);
    });
    if (!COLUNAS.every((nome) => posicao.has(nome))) continue;
    achouAba = true;

    folha.eachRow((row, numero) => {
      if (numero === 1) return;
      const ler = (nome: (typeof COLUNAS)[number]) => conteudo(row.getCell(posicao.get(nome)!));
      if (COLUNAS.every((nome) => ler(nome) === "")) return;

      const valor = ler("valor");
      const tipo = simplificar(String(ler("categoria")));
      const pagamento = simplificar(String(ler("pagamento")));
      const linha = regrasLancamento.safeParse({
        data: lerData(ler("data")),
        descricao: String(ler("descricao")),
        valor: typeof valor === "number" ? valor.toFixed(2) : String(valor),
        tipo: TIPOS.find((t) => t === tipo),
        pagamento: PAGAMENTOS.find((p) => p === pagamento),
      });
      if (linha.success) dados.push(linha.data);
      else ignoradas.push({ aba: folha.name, linha: numero, motivo: linha.error.issues[0]?.message ?? "Linha inválida." });
    });
  }

  if (achouAba) return { ok: true, dados, ignoradas };
  return {
    ok: false,
    erro: "A planilha precisa ter as colunas Data, Descrição, Valor, Categoria e Pagamento na primeira linha.",
  };
}
