"use client";

export default function Erro({ reset }: { reset: () => void }) {
  return (
    <main className="entrada">
      <h1>Não foi possível carregar o caixa</h1>
      <p>Seus lançamentos continuam salvos. Confira a internet e tente de novo.</p>
      <button className="botao" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
