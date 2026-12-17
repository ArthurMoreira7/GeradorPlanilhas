type Props = { faixa: string; rotulo?: string; children: React.ReactNode };

/** Placa de carro. O período "DEZ 2026" tem o formato de uma: 3 letras e 4 números. */
export function Placa({ faixa, rotulo, children }: Props) {
  const oculto = rotulo ? true : undefined;
  return (
    <span className="placa">
      <span className="placa-faixa" aria-hidden={oculto}>{faixa}</span>
      <span className="placa-texto" aria-hidden={oculto}>{children}</span>
      {rotulo && <span className="so-leitor">{rotulo}</span>}
    </span>
  );
}
