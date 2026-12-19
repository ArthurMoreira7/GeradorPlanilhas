"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { acaoRemoverUsuario } from "@/app/acoes";
import type { UsuarioListado } from "@/server/usuarios";
import { FALHA_DE_REDE, useAvisar } from "./avisos";
import { Janela } from "./janela";

const desde = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

/** Duas letras do nome, como num crachá. */
const iniciais = (nome: string) =>
  nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

export function ListaUsuarios({ lista, euId }: { lista: UsuarioListado[]; euId: number }) {
  const [removendo, setRemovendo] = useState<UsuarioListado | null>(null);
  const [enviando, iniciar] = useTransition();
  const avisar = useAvisar();

  function confirmar(usuario: UsuarioListado) {
    iniciar(async () => {
      try {
        const r = await acaoRemoverUsuario(usuario.id);
        setRemovendo(null);
        avisar({ texto: r.ok ? `${usuario.nome} não tem mais acesso.` : r.mensagem, erro: !r.ok });
      } catch (erro) {
        unstable_rethrow(erro);
        setRemovendo(null);
        avisar({ texto: FALHA_DE_REDE, erro: true });
      }
    });
  }

  return (
    <>
      <ul className="usuarios">
        {lista.map((u) => (
          <li key={u.id}>
            <span className="cracha" aria-hidden="true">{iniciais(u.nome)}</span>
            <span className="usuario-dados">
              <strong>{u.nome}{u.id === euId && <span className="voce"> (você)</span>}</strong>
              <span>{u.login} · desde {desde.format(u.criadoEm)}</span>
            </span>
            {u.id !== euId && (
              <button className="botao-texto perigo" aria-label={`Remover ${u.nome}`} onClick={() => setRemovendo(u)}>
                Remover
              </button>
            )}
          </li>
        ))}
      </ul>

      {removendo && (
        <Janela titulo={`Remover ${removendo.nome}?`} aoFechar={() => setRemovendo(null)}>
          <p>
            {removendo.nome} não vai mais conseguir entrar, e quem estiver usando o caixa agora com esse login
            sai na hora. Os lançamentos que essa pessoa fez continuam no caixa.
          </p>
          <div className="janela-acoes">
            <button className="botao" onClick={() => setRemovendo(null)}>Manter</button>
            <button className="botao botao-perigo" disabled={enviando} onClick={() => confirmar(removendo)}>
              {enviando ? "Removendo…" : "Remover"}
            </button>
          </div>
        </Janela>
      )}
    </>
  );
}
