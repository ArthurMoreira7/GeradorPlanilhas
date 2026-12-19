import type { Metadata } from "next";
import { ProvedorAvisos } from "@/components/avisos";
import { Topo } from "@/components/topo";
import { FormCadastro, FormTrocarSenha } from "@/components/forms-usuario";
import { ListaUsuarios } from "@/components/lista-usuarios";
import { exigirUsuario } from "@/server/sessao";
import { listarUsuarios } from "@/server/usuarios";

export const metadata: Metadata = { title: "Usuários · Uniautos" };

export default async function Usuarios() {
  const usuario = await exigirUsuario();
  const lista = await listarUsuarios();

  return (
    <ProvedorAvisos>
      <div className="painel-escuro">
        <Topo nome={usuario.nome} pagina="usuarios" />
        <div className="destaque destaque-simples">
          <h1>Usuários</h1>
          <p>
            Quem está aqui entra no caixa e vê e altera todos os lançamentos. Cadastre só quem trabalha
            com o dinheiro da oficina.
          </p>
        </div>
      </div>

      <main className="painel">
        <section className="novo" aria-labelledby="titulo-cadastro">
          <h2 id="titulo-cadastro">Cadastrar usuário</h2>
          <FormCadastro />
        </section>

        <div className="coluna">
          <section className="movimento" aria-labelledby="titulo-acesso">
            <h2 id="titulo-acesso">
              {lista.length === 1 ? "1 pessoa com acesso" : `${lista.length} pessoas com acesso`}
            </h2>
            <ListaUsuarios lista={lista} euId={usuario.id} />
          </section>

          <section className="movimento" aria-labelledby="titulo-senha">
            <h2 id="titulo-senha">Trocar minha senha</h2>
            <FormTrocarSenha />
          </section>
        </div>
      </main>
    </ProvedorAvisos>
  );
}
