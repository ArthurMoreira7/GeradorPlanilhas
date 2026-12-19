"use client";

import { useEffect, useState } from "react";
import { formatarMoeda } from "@/lib/dinheiro";

const DIGITOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * O saldo como o hodômetro de um carro: cada dígito é um tambor que gira até o
 * número certo. Gira ao abrir a página e toda vez que o saldo muda.
 */
export function Hodometro({ centavos }: { centavos: number }) {
  const texto = formatarMoeda(centavos).replace(/^-?R\$\s?/, "");
  const [ligado, setLigado] = useState(false);

  useEffect(() => {
    const quadro = requestAnimationFrame(() => setLigado(true));
    return () => cancelAnimationFrame(quadro);
  }, []);

  const caracteres = [...texto];
  return (
    <span className={centavos < 0 ? "hodometro negativo" : "hodometro"}>
      <span className="so-leitor">{formatarMoeda(centavos)}</span>
      <span className="hodometro-moeda" aria-hidden="true">
        {centavos < 0 ? "−R$" : "R$"}
      </span>
      <span className="hodometro-visor" aria-hidden="true">
        {caracteres.map((c, i) => {
          // A chave conta da direita: os centavos ficam no mesmo tambor quando o valor cresce.
          const chave = caracteres.length - i;
          if (!/\d/.test(c)) {
            return <span key={chave} className="hodometro-sinal">{c}</span>;
          }
          const alvo = ligado ? Number(c) : 0;
          return (
            <span key={chave} className={chave <= 2 ? "tambor tambor-centavos" : "tambor"}>
              <span className="tambor-fita" style={{ transform: `translateY(${-alvo}em)`, transitionDelay: `${chave * 70}ms` }}>
                {DIGITOS.map((d) => <span key={d}>{d}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
