"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Aviso = { texto: string; erro?: boolean };

const Contexto = createContext<(aviso: Aviso) => void>(() => {});

export const useAvisar = () => useContext(Contexto);

export const FALHA_DE_REDE =
  "Não foi possível falar com o sistema. Confira a internet e tente de novo.";

export function ProvedorAvisos({ children }: { children: React.ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const relogio = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(relogio);
  }, [aviso]);

  return (
    <Contexto value={setAviso}>
      {children}
      <div className="avisos" role="status">
        {aviso && <p className={aviso.erro ? "aviso aviso-erro" : "aviso"}>{aviso.texto}</p>}
      </div>
    </Contexto>
  );
}
