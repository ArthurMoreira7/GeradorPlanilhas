import { ProvedorAvisos } from "@/components/avisos";
import { Filtros } from "@/components/filtros";
import { Importar } from "@/components/importar";
import { Hodometro } from "@/components/hodometro";
import { ListaLancamentos } from "@/components/lista-lancamentos";
import { NovoLancamento } from "@/components/novo-lancamento";
import { SeletorPeriodo } from "@/components/seletor-periodo";
import { Topo } from "@/components/topo";
import { hojeNoBrasil } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { PAGAMENTOS, TIPOS } from "@/lib/lancamento";
import { lerPeriodo, nomeDoPeriodo, paraQuery } from "@/lib/periodo";
import { listar, resumir, sugestoes } from "@/server/lancamentos";
import { exigirUsuario } from "@/server/sessao";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Pagina({ searchParams }: Props) {
  const usuario = await exigirUsuario();

  const bruto = await searchParams;
  const param = (nome: string) => {
    const valor = bruto[nome];
    return typeof valor === "string" ? valor : undefined;
  };
  const hoje = hojeNoBrasil();
  const periodo = lerPeriodo({ mes: param("mes"), ano: param("ano") }, hoje);
  const filtros = {
    tipo: TIPOS.find((t) => t === param("tipo")),
    pagamento: PAGAMENTOS.find((p) => p === param("pagamento")),
    busca: param("busca")?.slice(0, 200),
  };
  const filtrando = Boolean(filtros.tipo || filtros.pagamento || filtros.busca);

  const [lista, resumo, descricoes] = await Promise.all([
    listar(periodo, filtros),
    resumir(periodo),
    sugestoes(),
  ]);
  const temMovimento = resumo.receitas > 0 || resumo.despesas > 0;
  const nome = nomeDoPeriodo(periodo);

  return (
    <ProvedorAvisos>
      <div className="painel-escuro">
        <Topo nome={usuario.nome} pagina="caixa" />
        <h1 className="so-leitor">Caixa de {nome}</h1>

        <div className="destaque">
          <SeletorPeriodo periodo={periodo} hoje={hoje} />

          <section className="caixa" aria-label={`Totais de ${nome}`}>
            <p className="caixa-titulo">Saldo em caixa</p>
            <Hodometro centavos={resumo.caixa} />
            <dl className="conta">
              <div className="receita">
                <dt>Receitas</dt>
                <dd>{formatarMoeda(resumo.receitas)}</dd>
              </div>
              <div className="despesa">
                <dt>Despesas</dt>
                <dd>{formatarMoeda(resumo.despesas)}</dd>
              </div>
              <div className="resultado">
                <dt>{periodo.tipo === "ano" ? "Resultado do ano" : "Resultado do mês"}</dt>
                <dd>{formatarMoeda(resumo.resultado)}</dd>
              </div>
            </dl>
            {temMovimento && (
              // Receitas contra despesas do período, lado a lado.
              <div className="balanca" aria-hidden="true">
                <span className="balanca-receita" style={{ flexGrow: resumo.receitas }} />
                <span className="balanca-despesa" style={{ flexGrow: resumo.despesas }} />
              </div>
            )}
          </section>
        </div>
      </div>

      <main className="painel">

        <section className="novo" aria-labelledby="titulo-novo">
          <h2 id="titulo-novo">Novo lançamento</h2>
          <NovoLancamento hoje={hoje} periodo={periodo} filtrando={filtrando} />
        </section>

        <section className="movimento" aria-labelledby="titulo-movimento">
          <div className="movimento-topo">
            <h2 id="titulo-movimento">Lançamentos de {nome}</h2>
            <div className="movimento-acoes">
              <Importar />
              {/* Links comuns: o navegador baixa o arquivo, sem trocar de página. */}
              {temMovimento && periodo.tipo === "mes" && (
                <a className="botao botao-planilha" href={`/api/planilha?${paraQuery(periodo)}`}>
                  Gerar planilha do mês
                </a>
              )}
              {temMovimento && (
                // A do ano traz uma aba para cada mês.
                <a
                  className={periodo.tipo === "ano" ? "botao botao-planilha" : "botao"}
                  href={`/api/planilha?ano=${periodo.ano}`}
                >
                  Gerar planilha do ano
                </a>
              )}
            </div>
          </div>
          {(temMovimento || filtrando) && <Filtros key={paraQuery(periodo)} periodo={periodo} filtros={filtros} />}
          <ListaLancamentos lista={lista} filtrando={filtrando} nomePeriodo={nome} hoje={hoje} />
        </section>
      </main>

      <datalist id="descricoes">
        {descricoes.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
    </ProvedorAvisos>
  );
}
