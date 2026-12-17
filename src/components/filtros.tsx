"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { NOME_PAGAMENTO, NOME_TIPO, PAGAMENTOS, TIPOS } from "@/lib/lancamento";
import { paraQuery, type Periodo } from "@/lib/periodo";

type Props = { periodo: Periodo; filtros: { tipo?: string; pagamento?: string; busca?: string } };

/** Os filtros vivem no endereço da página: recarregar ou voltar não os perde. */
export function Filtros({ periodo, filtros }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(relogio.current), []);

  function aplicar() {
    if (!form.current) return;
    const params = new URLSearchParams(paraQuery(periodo));
    for (const [nome, valor] of new FormData(form.current)) {
      if (typeof valor === "string" && valor.trim()) params.set(nome, valor.trim());
    }
    router.replace(`/?${params}`, { scroll: false });
  }

  function agendar(espera: number) {
    clearTimeout(relogio.current);
    relogio.current = setTimeout(aplicar, espera);
  }

  function limpar() {
    for (const campo of form.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select") ?? []) {
      campo.value = "";
    }
    agendar(0);
  }

  return (
    <form
      ref={form} className="filtros" role="search"
      onSubmit={(e) => {
        e.preventDefault();
        agendar(0);
      }}
      onChange={(e) => agendar(e.target instanceof HTMLInputElement ? 300 : 0)}
    >
      <input type="search" name="busca" aria-label="Buscar serviço ou produto" placeholder="Buscar" defaultValue={filtros.busca} />
      <select name="tipo" aria-label="Tipo" defaultValue={filtros.tipo ?? ""}>
        <option value="">Receitas e despesas</option>
        {TIPOS.map((t) => <option key={t} value={t}>{NOME_TIPO[t]}s</option>)}
      </select>
      <select name="pagamento" aria-label="Pagamento" defaultValue={filtros.pagamento ?? ""}>
        <option value="">Todos os pagamentos</option>
        {PAGAMENTOS.map((p) => <option key={p} value={p}>{NOME_PAGAMENTO[p]}</option>)}
      </select>
      {(filtros.busca || filtros.tipo || filtros.pagamento) && (
        <button type="button" className="botao-texto" onClick={limpar}>Limpar filtros</button>
      )}
    </form>
  );
}
