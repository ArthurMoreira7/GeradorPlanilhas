import type { NextRequest } from "next/server";
import { hojeNoBrasil } from "@/lib/datas";
import { lerPeriodo, paraQuery } from "@/lib/periodo";
import { gerarPlanilha } from "@/server/gerar-planilha";
import { listar, resumir } from "@/server/lancamentos";
import { exigirUsuario } from "@/server/sessao";

export async function GET(request: NextRequest) {
  await exigirUsuario();

  const params = request.nextUrl.searchParams;
  const periodo = lerPeriodo({ mes: params.get("mes"), ano: params.get("ano") }, hojeNoBrasil());
  const [lista, resumo] = await Promise.all([listar(periodo), resumir(periodo)]);
  const nome = `uniautos-${paraQuery(periodo).split("=")[1]}.xlsx`;

  return new Response(await gerarPlanilha(periodo, lista, resumo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "no-store",
    },
  });
}
