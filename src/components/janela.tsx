"use client";

import { useEffect, useRef } from "react";

type Props = { titulo: string; aoFechar: () => void; children: React.ReactNode };

/** <dialog> nativo: prende o foco, fecha com Esc e devolve o foco ao sair. */
export function Janela({ titulo, aoFechar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const janela = ref.current;
    janela?.showModal();
    return () => janela?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="janela"
      aria-label={titulo}
      onCancel={(evento) => {
        // O campo de arquivo também dispara "cancel" quando a escolha é desistida.
        if (evento.target !== ref.current) return;
        evento.preventDefault();
        aoFechar();
      }}
    >
      <div className="janela-topo">
        <h2>{titulo}</h2>
        <button type="button" className="botao-texto" onClick={aoFechar}>Fechar</button>
      </div>
      {children}
    </dialog>
  );
}
