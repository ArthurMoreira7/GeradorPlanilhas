import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createInterface } from "node:readline";
import { salvarUsuario } from "../src/server/auth";
import { avisosPorCampo, regrasCadastro, SENHA_MINIMA } from "../src/lib/usuario";

if (existsSync(".env")) loadEnvFile(".env");

// A senha nunca vem como argumento: argumentos ficam no histórico do terminal.
// Testes automatizados podem usar as variáveis de ambiente.
const terminal = createInterface({ input: process.stdin });
const linhas = terminal[Symbol.asyncIterator]();

async function perguntar(texto: string): Promise<string> {
  process.stdout.write(texto);
  return (await linhas.next()).value ?? "";
}

const nome = process.env.USUARIO_NOME ?? (await perguntar("Nome: "));
const login = process.env.USUARIO_LOGIN ?? (await perguntar("Login: "));
const senha =
  process.env.USUARIO_SENHA ??
  (await perguntar(`Senha (mínimo de ${SENHA_MINIMA} caracteres, aparece na tela): `));
terminal.close();

// As mesmas regras da página Usuários.
const lido = regrasCadastro.safeParse({ nome, login, senha, confirmacao: senha });
if (!lido.success) {
  for (const aviso of Object.values(avisosPorCampo(lido.error))) console.error(aviso);
  process.exit(1);
}

const resultado = await salvarUsuario(lido.data.nome, lido.data.login, lido.data.senha);
console.log(resultado === "criado" ? "Usuário criado." : "Senha trocada. As sessões abertas foram encerradas.");
