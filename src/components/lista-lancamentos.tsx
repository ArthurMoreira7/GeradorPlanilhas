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

const somar = (lista: Lancamento[]) =>
  lista.reduce((t, l) => t + (l.tipo === "receita" ? l.valorCentavos : -l.valorCentavos), 0);

/** Agrupa mantendo a ordem em que a lista já vem. */
function porDia(lista: Lancamento[]): [string, Lancamento[]][] {
  const grupos = new Map<string, Lancamento[]>();
  for (const l of lista) grupos.set(l.data, [...(grupos.get(l.data) ?? []), l]);
  return [...grupos];
}

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** "Hoje", "Ontem" ou "terça, 15/12". */
function nomeDoDia(data: string, hoje: string): string {
  if (data === hoje) return "Hoje";
  const dia = new Date(`${data}T00:00:00Z`);
  const ontem = new Date(`${hoje}T00:00:00Z`);
  ontem.setUTCDate(ontem.getUTCDate() - 1);
  if (dia.getTime() === ontem.getTime()) return "Ontem";
  const curta = formatarData(data);
  return `${SEMANA[dia.getUTCDay()]}, ${data.slice(0, 4) === hoje.slice(0, 4) ? curta.slice(0, 5) : curta}`;
}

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

  const soma = somar(lista);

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
            <thead className="so-leitor">
              <tr>
                <th scope="col">Serviço ou produto</th>
                <th scope="col">Pagamento</th>
                <th scope="col">Valor</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            {porDia(lista).map(([data, doDia]) => {
              const saldoDoDia = somar(doDia);
              return (
                <tbody key={data}>
                  <tr className="dia">
                    <th scope="rowgroup" colSpan={2}>
                      <time dateTime={data}>{nomeDoDia(data, hoje)}</time>
                    </th>
                    <td colSpan={2} className={saldoDoDia < 0 ? "dia-saldo negativo" : "dia-saldo"}>
                      {saldoDoDia < 0 ? "−" : "+"} {formatarMoeda(Math.abs(saldoDoDia))}
                    </td>
                  </tr>
                  {doDia.map((l) => (
                    <tr key={l.id} className={`linha ${l.tipo}`}>
                      <td className="c-descricao">{l.descricao}</td>
                      <td className="c-pagamento">{NOME_PAGAMENTO[l.pagamento]}</td>
                      <td className="c-valor">
                        <span className="so-leitor">{NOME_TIPO[l.tipo]}: </span>
                        {l.tipo === "receita" ? "+" : "−"} {formatarMoeda(l.valorCentavos)}
                      </td>
                      <td className="c-acoes">
                        <button
                          className="icone" aria-label={`Editar ${l.descricao}`} title="Editar"
                          onClick={() => setAberta({ modo: "editar", lancamento: l })}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
                        </button>
                        <button
                          className="icone perigo" aria-label={`Excluir ${l.descricao}`} title="Excluir"
                          onClick={() => setAberta({ modo: "excluir", lancamento: l })}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              );
            })}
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
