"use client";

import { useRouter } from "next/navigation";
import { formatarData } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { NOME_TIPO } from "@/lib/lancamento";
import { contem, mesDaData, paraQuery, type Periodo } from "@/lib/periodo";
import { useAvisar } from "./avisos";
import { FormLancamento } from "./form-lancamento";

type Props = { hoje: string; periodo: Periodo; filtrando: boolean };

export function NovoLancamento({ hoje, periodo, filtrando }: Props) {
  const avisar = useAvisar();
  const router = useRouter();
  return (
    <FormLancamento
      id={null}
      inicial={{ data: hoje, descricao: "", valor: "", tipo: "receita", pagamento: "pix" }}
      textoBotao="Salvar lançamento"
      aoSalvar={(campos, valor) => {
        avisar({ texto: `${NOME_TIPO[campos.tipo]} de ${formatarMoeda(valor)} salva em ${formatarData(campos.data)}.` });
        // Se a lista na tela não mostraria o que acabou de ser salvo, vai até ele.
        if (filtrando || !contem(periodo, campos.data)) router.push(`/?${paraQuery(mesDaData(campos.data))}`);
      }}
    />
  );
}
