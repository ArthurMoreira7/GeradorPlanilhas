"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { acaoExcluir } from "@/app/acoes";
import { formatarData } from "@/lib/datas";
import { centavosParaCampo, formatarMoeda } from "@/lib/dinheiro";
import { NOME_PAGAMENTO, NOME_TIPO, type Lancamento } from "@/lib/lancamento";
import { FALHA_DE_REDE, useAvisar } from "./avisos";
import { FormLancamento } from "./form-lancamento";
import { Janela } from "./janela";

type Props = { lista: Lancamento[]; filtrando: boolean; nomePeriodo: string; hoje: string };
type Aberta = { modo: "editar" | "excluir"; lancamento: Lancamento } | null;

export function ListaLancamentos({ lista, filtrando, nomePeriodo, hoje }: Props) {
  const [aberta, setAberta] = useState<Aberta>(null);
  const [excluindo, iniciar] = useTransition();
  const avisar = useAvisar();
  const fechar = () => setAberta(null);

  function confirmarExclusao(lancamento: Lancamento) {
    iniciar(async () => {
      try {
        await acaoExcluir(lancamento.id);
        fechar();
        avisar({ texto: `Lançamento excluído: ${lancamento.descricao}.` });
      } catch (erro) {
        unstable_rethrow(erro);
        fechar();
        avisar({ texto: FALHA_DE_REDE, erro: true });
      }
    });
  }

  const soma = lista.reduce((t, l) => t + (l.tipo === "receita" ? l.valorCentavos : -l.valorCentavos), 0);

  return (
    <>
      {lista.length === 0 ? (
        <p className="vazio">
          {filtrando
            ? "Nenhum lançamento com esses filtros. Mude a busca ou limpe os filtros."
            : `Nenhum lançamento em ${nomePeriodo}. Preencha o formulário para registrar o primeiro.`}
        </p>
      ) : (
        <>
          <table className="lista">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Serviço ou produto</th>
                <th scope="col">Pagamento</th>
                <th scope="col" className="numero">Valor</th>
                <th scope="col"><span className="so-leitor">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((l) => (
                <tr key={l.id}>
                  <td className="c-data">
                    <time dateTime={l.data} className={l.data === hoje ? "hoje" : undefined}>
                      {l.data === hoje ? "Hoje" : formatarData(l.data).slice(0, 5)}
                    </time>
                  </td>
                  <td className="c-descricao">{l.descricao}</td>
                  <td className="c-pagamento">{NOME_PAGAMENTO[l.pagamento]}</td>
                  <td className={`c-valor numero ${l.tipo}`}>
                    <span className="so-leitor">{NOME_TIPO[l.tipo]}: </span>
                    {l.tipo === "receita" ? "+" : "−"} {formatarMoeda(l.valorCentavos)}
                  </td>
                  <td className="c-acoes">
                    <button
                      className="botao-texto" aria-label={`Editar ${l.descricao}`}
                      onClick={() => setAberta({ modo: "editar", lancamento: l })}
                    >
                      Editar
                    </button>
                    <button
                      className="botao-texto perigo" aria-label={`Excluir ${l.descricao}`}
                      onClick={() => setAberta({ modo: "excluir", lancamento: l })}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="lista-rodape">
            {lista.length === 1 ? "1 lançamento" : `${lista.length} lançamentos`}
            {filtrando && `, somando ${formatarMoeda(soma)}`}
          </p>
        </>
      )}

      {aberta?.modo === "editar" && (
        <Janela titulo="Editar lançamento" aoFechar={fechar}>
          <FormLancamento
            id={aberta.lancamento.id}
            inicial={{
              data: aberta.lancamento.data,
              descricao: aberta.lancamento.descricao,
              valor: centavosParaCampo(aberta.lancamento.valorCentavos),
              tipo: aberta.lancamento.tipo,
              pagamento: aberta.lancamento.pagamento,
            }}
            textoBotao="Salvar alterações"
            aoSalvar={() => {
              fechar();
              avisar({ texto: "Alterações salvas." });
            }}
          />
        </Janela>
      )}
      {aberta?.modo === "excluir" && (
        <Janela titulo="Excluir este lançamento?" aoFechar={fechar}>
          <p>
            <strong>{aberta.lancamento.descricao}</strong>, {formatarMoeda(aberta.lancamento.valorCentavos)}, em{" "}
            {formatarData(aberta.lancamento.data)}. Não dá para desfazer.
          </p>
          <div className="janela-acoes">
            <button className="botao" onClick={fechar}>Manter</button>
            <button
              className="botao botao-perigo" disabled={excluindo}
              onClick={() => confirmarExclusao(aberta.lancamento)}
            >
              {excluindo ? "Excluindo…" : "Excluir"}
            </button>
          </div>
        </Janela>
      )}
    </>
  );
}
