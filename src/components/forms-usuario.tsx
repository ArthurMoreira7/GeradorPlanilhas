"use client";

import { useActionState, useId } from "react";
import { acaoCadastrarUsuario, acaoTrocarSenha, type EstadoFormulario } from "@/app/acoes";
import { SENHA_MINIMA } from "@/lib/usuario";

type CampoProps = {
  nome: string;
  rotulo: string;
  estado: EstadoFormulario;
  dica?: string;
} & React.InputHTMLAttributes<HTMLInputElement>;

/** Campo com rótulo, dica e o aviso do servidor ligado a ele. */
function Campo({ nome, rotulo, estado, dica, ...resto }: CampoProps) {
  const base = useId();
  const aviso = estado && !estado.ok ? estado.avisos[nome] : undefined;
  const descricao = [dica && `${base}-dica`, aviso && `${base}-aviso`].filter(Boolean).join(" ");
  return (
    <div className="campo">
      <label htmlFor={base}>{rotulo}</label>
      <input
        id={base} name={nome} aria-invalid={aviso ? true : undefined}
        aria-describedby={descricao || undefined}
        defaultValue={estado && !estado.ok ? estado.campos[nome] : undefined}
        {...resto}
      />
      {dica && <span className="dica" id={`${base}-dica`}>{dica}</span>}
      {aviso && <span className="erro" id={`${base}-aviso`} role="alert">{aviso}</span>}
    </div>
  );
}

function Confirmacao({ estado }: { estado: EstadoFormulario }) {
  return estado?.ok ? <p className="confirmado" role="status">{estado.mensagem}</p> : null;
}

export function FormCadastro() {
  const [estado, acao, enviando] = useActionState(acaoCadastrarUsuario, null);
  return (
    // A chave nova depois de um cadastro limpa o formulário para o próximo.
    <form action={acao} className="form-usuario" noValidate key={estado?.ok ? estado.mensagem : "form"}>
      <Campo nome="nome" rotulo="Nome" estado={estado} autoComplete="off" maxLength={100} required />
      <Campo
        nome="login" rotulo="Login" estado={estado} autoComplete="off" autoCapitalize="none"
        spellCheck={false} maxLength={40} required dica="É o que a pessoa digita para entrar. Ex.: joao.silva"
      />
      <Campo
        nome="senha" rotulo="Senha" estado={estado} type="password" autoComplete="new-password"
        minLength={SENHA_MINIMA} required dica={`Pelo menos ${SENHA_MINIMA} caracteres.`}
      />
      <Campo
        nome="confirmacao" rotulo="Repita a senha" estado={estado} type="password"
        autoComplete="new-password" required
      />
      <Confirmacao estado={estado} />
      <button className="botao botao-principal" disabled={enviando}>
        {enviando ? "Cadastrando…" : "Cadastrar usuário"}
      </button>
    </form>
  );
}

export function FormTrocarSenha() {
  const [estado, acao, enviando] = useActionState(acaoTrocarSenha, null);
  return (
    <form action={acao} className="form-usuario form-senha" noValidate>
      <Campo nome="atual" rotulo="Senha atual" estado={estado} type="password" autoComplete="current-password" required />
      <Campo
        nome="senha" rotulo="Senha nova" estado={estado} type="password" autoComplete="new-password"
        minLength={SENHA_MINIMA} required dica={`Pelo menos ${SENHA_MINIMA} caracteres.`}
      />
      <Campo nome="confirmacao" rotulo="Repita a senha nova" estado={estado} type="password" autoComplete="new-password" required />
      <Confirmacao estado={estado} />
      <button className="botao" disabled={enviando}>{enviando ? "Trocando…" : "Trocar senha"}</button>
    </form>
  );
}
