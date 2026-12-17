import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createInterface } from "node:readline";
import { salvarUsuario } from "../src/server/auth";
import { SENHA_MINIMA } from "../src/server/senha";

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

if (!nome.trim() || !login.trim() || senha.length < SENHA_MINIMA) {
  console.error(`Preencha nome, login e uma senha de pelo menos ${SENHA_MINIMA} caracteres.`);
  process.exit(1);
}

const resultado = await salvarUsuario(nome.trim(), login, senha);
console.log(resultado === "criado" ? "Usuário criado." : "Senha trocada. As sessões abertas foram encerradas.");
