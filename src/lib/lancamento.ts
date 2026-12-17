import { z } from "zod";
import { dataValida } from "./datas";
import { lerValor, VALOR_MAXIMO_CENTAVOS } from "./dinheiro";
import { ANO_MAXIMO, ANO_MINIMO } from "./periodo";

export const TIPOS = ["receita", "despesa"] as const;
export const PAGAMENTOS = ["pix", "dinheiro", "cartao"] as const;

export type Tipo = (typeof TIPOS)[number];
export type Pagamento = (typeof PAGAMENTOS)[number];

export const NOME_TIPO: Record<Tipo, string> = { receita: "Receita", despesa: "Despesa" };
export const NOME_PAGAMENTO: Record<Pagamento, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  cartao: "Cartão",
};

/** Campos como a pessoa preenche: tudo texto. */
export type CamposLancamento = {
  data: string;
  descricao: string;
  valor: string;
  tipo: Tipo;
  pagamento: Pagamento;
};

/** Campos já validados, prontos para o banco. */
export type DadosLancamento = {
  data: string;
  descricao: string;
  valorCentavos: number;
  tipo: Tipo;
  pagamento: Pagamento;
};

export type Lancamento = DadosLancamento & { id: string };

// A mesma regra serve para o formulário e para cada linha importada.
export const regrasLancamento = z
  .object({
    data: z
      .string()
      .refine(dataValida, "Informe uma data válida.")
      .refine((d) => {
        const ano = Number(d.slice(0, 4));
        return ano >= ANO_MINIMO && ano <= ANO_MAXIMO;
      }, `O ano precisa estar entre ${ANO_MINIMO} e ${ANO_MAXIMO}.`),
    descricao: z
      .string()
      .trim()
      .min(1, "Escreva o serviço ou produto.")
      .max(200, "Use no máximo 200 caracteres."),
    valor: z.string().transform((texto, ctx) => {
      const centavos = lerValor(texto);
      const problema =
        centavos === null
          ? "Digite um valor como 150,00."
          : centavos <= 0
            ? "O valor precisa ser maior que zero."
            : centavos > VALOR_MAXIMO_CENTAVOS
              ? "Esse valor é alto demais. Confira os dígitos."
              : null;
      if (centavos === null || problema) {
        ctx.addIssue({ code: "custom", message: problema ?? "Valor inválido." });
        return z.NEVER;
      }
      return centavos;
    }),
    tipo: z.enum(TIPOS, "Escolha receita ou despesa."),
    pagamento: z.enum(PAGAMENTOS, "Escolha PIX, dinheiro ou cartão."),
  })
  .transform(({ valor, ...resto }): DadosLancamento => ({ ...resto, valorCentavos: valor }));

export type ErrosLancamento = Partial<Record<keyof CamposLancamento, string>>;

export function errosPorCampo(erro: z.ZodError): ErrosLancamento {
  const erros: ErrosLancamento = {};
  for (const item of erro.issues) {
    const campo = item.path[0] as keyof CamposLancamento | undefined;
    if (campo && !erros[campo]) erros[campo] = item.message;
  }
  return erros;
}
