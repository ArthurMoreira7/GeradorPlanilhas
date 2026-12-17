// Datas são texto "AAAA-MM-DD". Um lançamento acontece em um dia, não em um
// instante, então não há fuso horário para converter nem para errar.

const FUSO = "America/Sao_Paulo";

/** O dia de hoje no Brasil, mesmo que o servidor esteja em outro fuso. */
export function hojeNoBrasil(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

export function dataValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto);
}

/** "2026-12-01" -> "01/12/2026" */
export function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}
