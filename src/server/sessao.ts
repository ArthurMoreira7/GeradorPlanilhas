import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { encerrarSessao, usuarioDoToken, type Usuario } from "./auth";

const COOKIE = "uniautos_sessao";

export async function gravarCookie(token: string, expiraEm: Date) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiraEm,
  });
}

export async function encerrarSessaoAtual() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await encerrarSessao(token);
  jar.delete(COOKIE);
}

export const usuarioAtual = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? usuarioDoToken(token) : null;
});

/** Toda página e toda ação que toca em dados começa por aqui. */
export async function exigirUsuario(): Promise<Usuario> {
  return (await usuarioAtual()) ?? redirect("/entrar");
}

/** O token deste aparelho, para manter esta sessão quando a senha muda. */
export async function tokenAtual(): Promise<string> {
  return (await cookies()).get(COOKIE)?.value ?? "";
}
