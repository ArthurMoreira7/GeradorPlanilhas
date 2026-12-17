export type Periodo =
  | { tipo: "mes"; ano: number; mes: number }
  | { tipo: "ano"; ano: number };

export const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
] as const;

export const ANO_MINIMO = 2000;
export const ANO_MAXIMO = 2100;

const doisDigitos = (n: number) => String(n).padStart(2, "0");
const anoAceito = (ano: number) => ano >= ANO_MINIMO && ano <= ANO_MAXIMO;

export function mesDaData(data: string): Periodo {
  return { tipo: "mes", ano: Number(data.slice(0, 4)), mes: Number(data.slice(5, 7)) };
}

/** Lê ?mes=2026-12 ou ?ano=2026. Qualquer outra coisa cai no mês atual. */
export function lerPeriodo(
  params: { mes?: string | null; ano?: string | null },
  hoje: string,
): Periodo {
  const mes = params.mes?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (mes && anoAceito(Number(mes[1]))) {
    return { tipo: "mes", ano: Number(mes[1]), mes: Number(mes[2]) };
  }
  if (params.ano && /^\d{4}$/.test(params.ano) && anoAceito(Number(params.ano))) {
    return { tipo: "ano", ano: Number(params.ano) };
  }
  return mesDaData(hoje);
}

export function limites(p: Periodo): { inicio: string; fim: string } {
  if (p.tipo === "ano") return { inicio: `${p.ano}-01-01`, fim: `${p.ano}-12-31` };
  const ultimoDia = new Date(Date.UTC(p.ano, p.mes, 0)).getUTCDate();
  const prefixo = `${p.ano}-${doisDigitos(p.mes)}`;
  return { inicio: `${prefixo}-01`, fim: `${prefixo}-${doisDigitos(ultimoDia)}` };
}

/** Período vizinho, ou null quando sairia dos anos aceitos. */
export function deslocar(p: Periodo, passo: 1 | -1): Periodo | null {
  if (p.tipo === "ano") {
    return anoAceito(p.ano + passo) ? { tipo: "ano", ano: p.ano + passo } : null;
  }
  const indice = p.ano * 12 + (p.mes - 1) + passo;
  const ano = Math.floor(indice / 12);
  return anoAceito(ano) ? { tipo: "mes", ano, mes: (indice % 12) + 1 } : null;
}

export function contem(p: Periodo, data: string): boolean {
  const { inicio, fim } = limites(p);
  return data >= inicio && data <= fim;
}

export function paraQuery(p: Periodo): string {
  return p.tipo === "ano" ? `ano=${p.ano}` : `mes=${p.ano}-${doisDigitos(p.mes)}`;
}

/** "dezembro de 2026" ou "2026" */
export function nomeDoPeriodo(p: Periodo): string {
  return p.tipo === "ano" ? String(p.ano) : `${MESES[p.mes - 1]} de ${p.ano}`;
}
