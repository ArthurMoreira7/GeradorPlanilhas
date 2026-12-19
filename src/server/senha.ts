import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const TAMANHO = 64;
const CUSTO = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export { SENHA_MINIMA } from "@/lib/usuario";

function derivar(senha: string, sal: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(senha.normalize("NFKC"), sal, TAMANHO, CUSTO, (erro, chave) =>
      erro ? reject(erro) : resolve(chave),
    );
  });
}

export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  return `${sal.toString("hex")}:${(await derivar(senha, sal)).toString("hex")}`;
}

export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  const [sal = "", esperado = ""] = hash.split(":");
  const chave = await derivar(senha, Buffer.from(sal, "hex"));
  const alvo = Buffer.from(esperado, "hex");
  return chave.length === alvo.length && timingSafeEqual(chave, alvo);
}
