import { z } from "zod";

// Sem importar nada do servidor: estas regras também valem na tela.
export const SENHA_MINIMA = 8;
const SENHA_MAXIMA = 200;

const senha = z
  .string()
  .min(SENHA_MINIMA, `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`)
  .max(SENHA_MAXIMA, `Use no máximo ${SENHA_MAXIMA} caracteres.`);

const mesmaSenha = (d: { senha: string; confirmacao: string }) => d.senha === d.confirmacao;
const AVISO_CONFIRMACAO = { message: "As duas senhas não são iguais.", path: ["confirmacao"] };

export const regrasCadastro = z
  .object({
    nome: z.string().trim().min(1, "Escreva o nome da pessoa.").max(100, "Use no máximo 100 caracteres."),
    login: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9._-]{3,40}$/,
        "Use de 3 a 40 letras sem acento, números, ponto, hífen ou sublinhado.",
      ),
    senha,
    confirmacao: z.string(),
  })
  .refine(mesmaSenha, AVISO_CONFIRMACAO);

export const regrasTrocaDeSenha = z
  .object({ atual: z.string().min(1, "Digite a senha que você usa hoje."), senha, confirmacao: z.string() })
  .refine(mesmaSenha, AVISO_CONFIRMACAO);

/** O primeiro aviso de cada campo, para mostrar embaixo dele. */
export function avisosPorCampo(erro: z.ZodError): Record<string, string> {
  const avisos: Record<string, string> = {};
  for (const item of erro.issues) {
    const campo = String(item.path[0] ?? "");
    if (campo && !avisos[campo]) avisos[campo] = item.message;
  }
  return avisos;
}
