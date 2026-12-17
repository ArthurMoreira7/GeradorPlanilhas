"use client";

import { unstable_rethrow } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { acaoSalvar } from "@/app/acoes";
import {
  NOME_PAGAMENTO, NOME_TIPO, PAGAMENTOS, TIPOS,
  type CamposLancamento, type ErrosLancamento,
} from "@/lib/lancamento";
import { FALHA_DE_REDE } from "./avisos";

type Props = {
  id: string | null;
  inicial: CamposLancamento;
  textoBotao: string;
  aoSalvar: (campos: CamposLancamento, valorCentavos: number) => void;
};

/** O mesmo formulário cria e edita. */
export function FormLancamento({ id, inicial, textoBotao, aoSalvar }: Props) {
  const [campos, setCampos] = useState(inicial);
  const [erros, setErros] = useState<ErrosLancamento>({});
  const [mensagem, setMensagem] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const descricao = useRef<HTMLInputElement>(null);
  const base = useId();

  function mudar<C extends keyof CamposLancamento>(campo: C, valor: CamposLancamento[C]) {
    setCampos((atual) => ({ ...atual, [campo]: valor }));
    setErros((atual) => ({ ...atual, [campo]: undefined }));
  }

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (salvando) return;
    iniciar(async () => {
      setMensagem(undefined);
      try {
        const resultado = await acaoSalvar(id, campos);
        if (!resultado.ok) {
          setErros(resultado.erros);
          setMensagem(resultado.mensagem);
          return;
        }
        setErros({});
        if (id === null) {
          // Data, tipo e pagamento ficam: é comum lançar vários parecidos em seguida.
          setCampos((atual) => ({ ...atual, descricao: "", valor: "" }));
          descricao.current?.focus();
        }
        aoSalvar(campos, resultado.valorCentavos);
      } catch (erro) {
        unstable_rethrow(erro); // sessão expirada: deixa o Next levar ao login
        setMensagem(FALHA_DE_REDE);
      }
    });
  }

  const ligarErro = (campo: keyof CamposLancamento) => ({
    "aria-invalid": erros[campo] ? true : undefined,
    "aria-describedby": erros[campo] ? `${base}-${campo}` : undefined,
  });
  const mostrarErro = (campo: keyof CamposLancamento) =>
    erros[campo] && (
      <span className="erro" id={`${base}-${campo}`} role="alert">
        {erros[campo]}
      </span>
    );

  return (
    <form onSubmit={enviar} className="form-lancamento" noValidate>
      <fieldset className="escolha escolha-tipo">
        <legend>Tipo</legend>
        {TIPOS.map((tipo) => (
          <label key={tipo}>
            <input
              type="radio" name={`${base}-tipo`} checked={campos.tipo === tipo}
              onChange={() => mudar("tipo", tipo)}
            />
            <span>{NOME_TIPO[tipo]}</span>
          </label>
        ))}
      </fieldset>

      <div className="campo">
        <label htmlFor={`${base}-d`}>Serviço ou produto</label>
        <input
          id={`${base}-d`} ref={descricao} list="descricoes" autoComplete="off" maxLength={200}
          value={campos.descricao} onChange={(e) => mudar("descricao", e.target.value)}
          {...ligarErro("descricao")}
        />
        {mostrarErro("descricao")}
      </div>

      <div className="campo campo-meio">
        <label htmlFor={`${base}-v`}>Valor em reais</label>
        <input
          id={`${base}-v`} inputMode="decimal" autoComplete="off" placeholder="0,00"
          value={campos.valor} onChange={(e) => mudar("valor", e.target.value)}
          {...ligarErro("valor")}
        />
        {mostrarErro("valor")}
      </div>

      <div className="campo campo-meio">
        <label htmlFor={`${base}-dt`}>Data</label>
        <input
          id={`${base}-dt`} type="date"
          value={campos.data} onChange={(e) => mudar("data", e.target.value)}
          {...ligarErro("data")}
        />
        {mostrarErro("data")}
      </div>

      <fieldset className="escolha">
        <legend>Pagamento</legend>
        {PAGAMENTOS.map((pagamento) => (
          <label key={pagamento}>
            <input
              type="radio" name={`${base}-pagamento`} checked={campos.pagamento === pagamento}
              onChange={() => mudar("pagamento", pagamento)}
            />
            <span>{NOME_PAGAMENTO[pagamento]}</span>
          </label>
        ))}
      </fieldset>

      {mensagem && <p className="erro" role="alert">{mensagem}</p>}
      <button className="botao botao-principal" disabled={salvando}>
        {salvando ? "Salvando…" : textoBotao}
      </button>
    </form>
  );
}
