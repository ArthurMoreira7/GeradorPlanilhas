import Link from "next/link";
import { acaoSair } from "@/app/acoes";

type Props = { nome: string; pagina: "caixa" | "usuarios" };

export function Topo({ nome, pagina }: Props) {
  const atual = (essa: Props["pagina"]) => (pagina === essa ? "page" : undefined);
  return (
    <header className="topo">
      <p className="marca">Uniautos</p>
      <nav className="topo-nav" aria-label="Páginas">
        <Link href="/" aria-current={atual("caixa")}>Caixa</Link>
        <Link href="/usuarios" aria-current={atual("usuarios")}>Usuários</Link>
      </nav>
      <form action={acaoSair}>
        <span>{nome}</span>
        <button className="botao-texto">Sair</button>
      </form>
    </header>
  );
}
