import { acaoSair } from "@/app/acoes";
import { ProvedorAvisos } from "@/components/avisos";
import { Filtros } from "@/components/filtros";
import { Importar } from "@/components/importar";
import { ListaLancamentos } from "@/components/lista-lancamentos";
import { NovoLancamento } from "@/components/novo-lancamento";
import { SeletorPeriodo } from "@/components/seletor-periodo";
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
      <header className="topo">
        <h1>Uniautos</h1>
        <form action={acaoSair}>
          <span>{usuario.nome}</span>
          <button className="botao-texto">Sair</button>
        </form>
      </header>

      <main className="painel">
        <SeletorPeriodo periodo={periodo} hoje={hoje} />

        <section className="caixa" aria-label={`Totais de ${nome}`}>
          <dl className="conta">
            <div className="receita">
              <dt>Receitas</dt>
              <dd>{formatarMoeda(resumo.receitas)}</dd>
            </div>
            <div className="despesa">
              <dt>Despesas</dt>
              <dd>{formatarMoeda(resumo.despesas)}</dd>
            </div>
            <div>
              <dt>{periodo.tipo === "ano" ? "Resultado do ano" : "Resultado do mês"}</dt>
              <dd>{formatarMoeda(resumo.resultado)}</dd>
            </div>
            <div className="saldo">
              <dt>Saldo em caixa</dt>
              <dd className={resumo.caixa < 0 ? "negativo" : undefined}>{formatarMoeda(resumo.caixa)}</dd>
            </div>
          </dl>
        </section>

        <section className="novo" aria-labelledby="titulo-novo">
          <h2 id="titulo-novo">Novo lançamento</h2>
          <NovoLancamento hoje={hoje} periodo={periodo} filtrando={filtrando} />
        </section>

        <section className="movimento" aria-labelledby="titulo-movimento">
          <div className="movimento-topo">
            <h2 id="titulo-movimento">Lançamentos de {nome}</h2>
            <div className="movimento-acoes">
              <Importar />
              {temMovimento && (
                // Link comum: o navegador baixa o arquivo, sem trocar de página.
                <a className="botao botao-planilha" href={`/api/planilha?${paraQuery(periodo)}`}>
                  Gerar planilha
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
