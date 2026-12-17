import { describe, expect, it } from "vitest";
import { dataValida, hojeNoBrasil } from "@/lib/datas";
import { centavosParaCampo, lerValor } from "@/lib/dinheiro";
import { errosPorCampo, regrasLancamento } from "@/lib/lancamento";
import { deslocar, lerPeriodo, limites } from "@/lib/periodo";

describe("lerValor", () => {
  it.each([
    ["150", 15000], ["150,5", 15050], ["1.234,56", 123456], ["1234,56", 123456],
    ["80.50", 8050], ["1.234", 123400], ["R$ 19,90", 1990], ["0,29", 29], ["1.000.000,00", 100000000],
  ])("%s vira %i centavos", (texto, centavos) => {
    expect(lerValor(texto)).toBe(centavos);
  });

  it.each(["", "abc", "-50", "1,2,3", "10,999", "1.23,45", "1e5", "Infinity"])("recusa %j", (texto) => {
    expect(lerValor(texto)).toBeNull();
  });

  it("ida e volta do campo de edição", () => {
    for (const c of [1, 29, 1990, 123456, 9_999_999_999]) expect(lerValor(centavosParaCampo(c))).toBe(c);
  });
});

describe("datas", () => {
  it("às 22h no Brasil ainda é hoje, embora em UTC já seja amanhã", () => {
    expect(hojeNoBrasil(new Date("2026-12-18T01:00:00Z"))).toBe("2026-12-17");
  });
  it("recusa dias que não existem", () => {
    expect(dataValida("2026-02-29")).toBe(false);
    expect(dataValida("2028-02-29")).toBe(true);
    expect(dataValida("2026-13-01")).toBe(false);
  });
});

describe("período", () => {
  it("lê mês, ano e volta ao mês atual quando o endereço é inválido", () => {
    expect(lerPeriodo({ mes: "2027-01" }, "2026-12-17")).toEqual({ tipo: "mes", ano: 2027, mes: 1 });
    expect(lerPeriodo({ ano: "2025" }, "2026-12-17")).toEqual({ tipo: "ano", ano: 2025 });
    expect(lerPeriodo({ mes: "2026-13" }, "2026-12-17")).toEqual({ tipo: "mes", ano: 2026, mes: 12 });
  });
  it("vira o ano nas duas direções", () => {
    expect(deslocar({ tipo: "mes", ano: 2026, mes: 12 }, 1)).toEqual({ tipo: "mes", ano: 2027, mes: 1 });
    expect(deslocar({ tipo: "mes", ano: 2027, mes: 1 }, -1)).toEqual({ tipo: "mes", ano: 2026, mes: 12 });
    expect(deslocar({ tipo: "ano", ano: 2100 }, 1)).toBeNull();
  });
  it("sabe o último dia do mês", () => {
    expect(limites({ tipo: "mes", ano: 2028, mes: 2 }).fim).toBe("2028-02-29");
  });
});

describe("regras do lançamento", () => {
  it("aceita qualquer ano, não só 2026", () => {
    const r = regrasLancamento.safeParse({
      data: "2027-01-01", descricao: " Lavagem ", valor: "50", tipo: "receita", pagamento: "pix",
    });
    expect(r.data).toEqual({
      data: "2027-01-01", descricao: "Lavagem", valorCentavos: 5000, tipo: "receita", pagamento: "pix",
    });
  });
  it("explica o erro em cada campo", () => {
    const r = regrasLancamento.safeParse({ data: "", descricao: " ", valor: "0", tipo: "x" });
    expect(Object.keys(errosPorCampo(r.error!)).sort()).toEqual([
      "data", "descricao", "pagamento", "tipo", "valor",
    ]);
  });
});
