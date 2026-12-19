"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { acaoImportar, type ResultadoImportar } from "@/app/acoes";
import { FALHA_DE_REDE } from "./avisos";
import { Janela } from "./janela";

const TAMANHO_MAXIMO = 3 * 1024 * 1024;
/** Na planilha do ano, dizer só "linha 4" não basta: há uma linha 4 em cada mês. */
const variasAbas = (ignoradas: { aba: string }[]) => new Set(ignoradas.map((i) => i.aba)).size > 1;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function Importar() {
  const [aberta, setAberta] = useState(false);
  const [resultado, setResultado] = useState<ResultadoImportar | null>(null);
  const [enviando, iniciar] = useTransition();

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const arquivo = dados.get("arquivo");
    if (arquivo instanceof File && arquivo.size > TAMANHO_MAXIMO) {
      setResultado({ ok: false, erro: "A planilha passa de 3 MB. Divida em arquivos menores." });
      return;
    }
    iniciar(async () => {
      try {
        setResultado(await acaoImportar(dados));
      } catch (erro) {
        unstable_rethrow(erro);
        setResultado({ ok: false, erro: FALHA_DE_REDE });
      }
    });
  }

  function abrir() {
    setResultado(null);
    setAberta(true);
  }

  return (
    <>
      <button className="botao" onClick={abrir}>Importar planilha</button>
      {aberta && (
        <Janela titulo="Importar planilha" aoFechar={() => setAberta(false)}>
          <p>
            Use a planilha gerada pelo sistema antigo ou por este. Lançamentos que já estão aqui não são
            repetidos.
          </p>
          <form onSubmit={enviar} className="form-importar">
            <label className="campo">
              <span>Arquivo .xlsx</span>
              <input type="file" name="arquivo" accept=".xlsx" required onChange={() => setResultado(null)} />
            </label>
            {resultado && !resultado.ok && <p className="erro" role="alert">{resultado.erro}</p>}
            {resultado?.ok && (
              <div role="status" className="importar-resultado">
                <p>
                  <strong>{plural(resultado.importados, "lançamento importado", "lançamentos importados")}.</strong>{" "}
                  {resultado.repetidos > 0 && `${plural(resultado.repetidos, "já existia", "já existiam")}.`}
                </p>
                {resultado.ignoradas.length > 0 && (
                  <>
                    <p>{plural(resultado.ignoradas.length, "linha não entrou", "linhas não entraram")}:</p>
                    <ul>
                      {resultado.ignoradas.slice(0, 50).map((i) => (
                        <li key={`${i.aba}-${i.linha}`}>
                          {variasAbas(resultado.ignoradas) ? `${i.aba}, linha` : "Linha"} {i.linha}: {i.motivo}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            <button className="botao botao-principal" disabled={enviando}>
              {enviando ? "Importando…" : "Importar"}
            </button>
          </form>
        </Janela>
      )}
    </>
  );
}
