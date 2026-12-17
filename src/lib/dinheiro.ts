// Dinheiro é sempre um inteiro de centavos. Reais com vírgula só existem na
// tela e na planilha.

export const VALOR_MAXIMO_CENTAVOS = 9_999_999_999; // R$ 99.999.999,99

const formatador = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatarMoeda(centavos: number): string {
  return formatador.format(centavos / 100);
}

/** 123456 -> "1234,56", para preencher o campo de edição. */
export function centavosParaCampo(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}

/**
 * Lê o que a pessoa digitou: "1.234,56", "1234,5", "R$ 80" ou "80.50".
 * Devolve null quando não é um valor em reais.
 */
export function lerValor(texto: string): number | null {
  let limpo = texto.replace(/R\$/i, "").replace(/\s/g, "");

  if (limpo.includes(",")) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(limpo)) return null;
    limpo = limpo.replaceAll(".", "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    // "1.234" no Brasil é mil duzentos e trinta e quatro.
    limpo = limpo.replaceAll(".", "");
  }

  if (!/^\d+(\.\d{0,2})?$/.test(limpo)) return null;
  return Math.round(Number(limpo) * 100);
}
