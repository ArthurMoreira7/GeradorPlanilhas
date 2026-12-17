import { redirect } from "next/navigation";
import { FormLogin } from "@/components/form-login";
import { Placa } from "@/components/placa";
import { usuarioAtual } from "@/server/sessao";

export default async function Entrar() {
  if (await usuarioAtual()) redirect("/");
  return (
    <main className="entrada">
      <h1>
        <Placa faixa="Controle de caixa">Uniautos</Placa>
      </h1>
      <FormLogin />
    </main>
  );
}
