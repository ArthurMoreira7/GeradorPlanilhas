import Link from "next/link";
import { contem, deslocar, mesDaData, MESES, nomeDoPeriodo, paraQuery, type Periodo } from "@/lib/periodo";
import { Placa } from "./placa";

function Seta({ destino, desenho }: { destino: Periodo | null; desenho: string }) {
  if (!destino) return null;
  return (
    <Link href={`/?${paraQuery(destino)}`} className="seta" aria-label={`Ver ${nomeDoPeriodo(destino)}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={desenho} />
      </svg>
    </Link>
  );
}

export function SeletorPeriodo({ periodo, hoje }: { periodo: Periodo; hoje: string }) {
  const letras = periodo.tipo === "ano" ? "ANO" : MESES[periodo.mes - 1]!.slice(0, 3).toUpperCase();
  const mesAtual = mesDaData(hoje);
  const noMesAtual = periodo.tipo === "mes" && contem(periodo, hoje);

  return (
    <nav className="periodo" aria-label="Período">
      <div className="periodo-placa">
        <Seta destino={deslocar(periodo, -1)} desenho="M15 5l-7 7 7 7" />
        <Placa faixa="Uniautos" rotulo={nomeDoPeriodo(periodo)}>
          {letras} {periodo.ano}
        </Placa>
        <Seta destino={deslocar(periodo, 1)} desenho="M9 5l7 7-7 7" />
      </div>
      <p className="periodo-atalhos">
        {periodo.tipo === "mes" && <Link href={`/?ano=${periodo.ano}`}>Ver o ano de {periodo.ano}</Link>}
        {!noMesAtual && <Link href={`/?${paraQuery(mesAtual)}`}>Voltar para {nomeDoPeriodo(mesAtual)}</Link>}
      </p>
    </nav>
  );
}
