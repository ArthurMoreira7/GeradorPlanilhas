"use client";

import { useActionState } from "react";
import { acaoEntrar } from "@/app/acoes";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState(acaoEntrar, null);
  return (
    <form action={acao} className="form-login">
      <label className="campo">
        <span>Login</span>
        <input name="login" autoComplete="username" autoCapitalize="none" defaultValue={estado?.login} required />
      </label>
      <label className="campo">
        <span>Senha</span>
        <input name="senha" type="password" autoComplete="current-password" required />
      </label>
      {estado && <p className="erro" role="alert">{estado.erro}</p>}
      <button className="botao botao-principal" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
