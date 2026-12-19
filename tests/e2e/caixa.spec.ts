import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";
import { expect, test, type Page } from "@playwright/test";

// O banco é compartilhado entre os testes e entre execuções, então cada um usa
// um mês só seu e um nome único.
const unico = () => Math.random().toString(36).slice(2, 8);
const mesAleatorio = () => `20${30 + Math.floor(Math.random() * 60)}-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}`;

async function entrar(page: Page) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel("Login").fill("maria");
  await page.getByLabel("Senha").fill("senha-de-teste");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Novo lançamento" })).toBeVisible();
}

test("sem login não há página nem planilha", async ({ page, request }) => {
  const planilha = await request.get("/api/planilha", { maxRedirects: 0 });
  expect(planilha.status()).toBe(307);
  expect(planilha.headers()["location"]).toContain("/entrar");

  await page.goto("/entrar");
  await page.getByLabel("Login").fill("maria");
  await page.getByLabel("Senha").fill("errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Login ou senha incorretos.")).toBeVisible();
});

test("lança, edita, gera a planilha e exclui", async ({ page }) => {
  const nome = `Troca de óleo ${unico()}`;
  const mes = mesAleatorio();
  await entrar(page);

  const novo = page.getByRole("region", { name: "Novo lançamento" });
  await novo.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(novo.getByText("Escreva o serviço ou produto.")).toBeVisible();
  await expect(novo.getByText("Digite um valor como 150,00.")).toBeVisible();

  await novo.getByLabel("Serviço ou produto").fill(nome);
  await novo.getByLabel("Valor em reais").fill("1.234,56");
  await novo.getByLabel("Data").fill(`${mes}-15`);
  await novo.getByLabel("Dinheiro").check();
  await novo.getByRole("button", { name: "Salvar lançamento" }).click();
  // Salvou em outro mês: a tela vai até ele.
  await expect(page).toHaveURL(new RegExp(`mes=${mes}`));
  const linha = page.getByRole("row", { name: new RegExp(nome) });
  await expect(linha).toContainText("1.234,56");
  await expect(novo.getByLabel("Serviço ou produto")).toHaveValue("");

  await linha.getByRole("button", { name: /Editar/ }).click();
  const janela = page.getByRole("dialog");
  await expect(janela.getByLabel("Valor em reais")).toHaveValue("1234,56");
  await janela.getByLabel("Valor em reais").fill("99,90");
  await janela.getByLabel("Despesa").check();
  await janela.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(janela).toBeHidden();
  await expect(linha).toContainText("− R$ 99,90");

  const espera = page.waitForEvent("download");
  await page.getByRole("link", { name: "Gerar planilha do mês" }).click();
  const arquivo = await espera;
  expect(arquivo.suggestedFilename()).toBe(`uniautos-${mes}.xlsx`);
  const livro = new ExcelJS.Workbook();
  await livro.xlsx.load(new Uint8Array(await readFile(await arquivo.path())).buffer);
  expect(livro.worksheets).toHaveLength(2); // Resumo e a aba do mês
  const valores: unknown[] = [];
  livro.worksheets[1]!.eachRow((r) => {
    if (r.getCell(2).value === nome) valores.push(r.getCell(3).value, r.getCell(4).value);
  });
  expect(valores).toEqual([99.9, "Despesa"]);

  const esperaAno = page.waitForEvent("download");
  await page.getByRole("link", { name: "Gerar planilha do ano" }).click();
  expect((await esperaAno).suggestedFilename()).toBe(`uniautos-${mes.slice(0, 4)}.xlsx`);

  await linha.getByRole("button", { name: /Excluir/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
  await expect(linha).toBeHidden();
});

test("importa a planilha do sistema antigo e filtra", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Importar planilha" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel("Arquivo .xlsx").setInputFiles("tests/fixtures/planilha-sistema-antigo.xlsx");
  await janela.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(janela.getByRole("status")).toContainText("Linha 6");
  await janela.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(janela.getByRole("status")).toContainText("0 lançamentos importados. 4 já existiam.");
  await janela.getByRole("button", { name: "Fechar" }).click();

  await page.goto("/?mes=2026-03");
  await expect(page.getByRole("row", { name: /Troca de óleo/ })).toHaveCount(2);
  await page.getByPlaceholder("Buscar").fill("OLEO");
  await expect(page).toHaveURL(/busca=OLEO/);
  await expect(page.getByText("2 lançamentos, somando R$ 361,00")).toBeVisible();
  await page.getByPlaceholder("Buscar").fill("pneu");
  await expect(page.getByText("Nenhum lançamento com esses filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByRole("row", { name: /Troca de óleo/ })).toHaveCount(2);
});

test("sair encerra a sessão", async ({ page }) => {
  await entrar(page);
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
});

test("sem internet, o que foi digitado continua no formulário", async ({ page, context }) => {
  await entrar(page);
  const novo = page.getByRole("region", { name: "Novo lançamento" });
  await novo.getByLabel("Serviço ou produto").fill("Lavagem");
  await novo.getByLabel("Valor em reais").fill("50");
  await context.setOffline(true);
  await novo.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(novo.getByText("Confira a internet")).toBeVisible();
  await expect(novo.getByLabel("Serviço ou produto")).toHaveValue("Lavagem");
});

test("salvar com a sessão encerrada leva ao login", async ({ page, context }) => {
  await entrar(page);
  const novo = page.getByRole("region", { name: "Novo lançamento" });
  await novo.getByLabel("Serviço ou produto").fill("Lavagem");
  await novo.getByLabel("Valor em reais").fill("50");
  await context.clearCookies();
  await novo.getByRole("button", { name: "Salvar lançamento" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
});

test("cadastra um usuário, que entra e depois perde o acesso", async ({ page, browser }) => {
  const login = `func.${unico()}`;
  const nome = `Funcionário ${login}`;
  await entrar(page);
  await page.getByRole("link", { name: "Usuários" }).click();
  const cadastro = page.getByRole("region", { name: "Cadastrar usuário" });

  await cadastro.getByLabel("Nome").fill(nome);
  await cadastro.getByLabel("Login").fill("maria");
  await cadastro.getByLabel("Senha", { exact: true }).fill("senha-do-func");
  await cadastro.getByLabel("Repita a senha").fill("senha-do-func");
  await cadastro.getByRole("button", { name: "Cadastrar usuário" }).click();
  await expect(cadastro.getByText("Esse login já está em uso.")).toBeVisible();
  await expect(cadastro.getByLabel("Nome")).toHaveValue(nome);

  await cadastro.getByLabel("Login").fill(login);
  await cadastro.getByLabel("Senha", { exact: true }).fill("senha-do-func");
  await cadastro.getByLabel("Repita a senha").fill("senha-do-func");
  await cadastro.getByRole("button", { name: "Cadastrar usuário" }).click();
  await expect(cadastro.getByRole("status")).toContainText(`login ${login}`);
  await expect(cadastro.getByLabel("Nome")).toHaveValue("");

  const outro = await (await browser.newContext()).newPage();
  await outro.goto("/entrar");
  await outro.getByLabel("Login").fill(login);
  await outro.getByLabel("Senha").fill("senha-do-func");
  await outro.getByRole("button", { name: "Entrar" }).click();
  await expect(outro.getByRole("heading", { name: "Novo lançamento" })).toBeVisible();

  await page.getByRole("button", { name: `Remover ${nome}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText(`${nome} não tem mais acesso.`)).toBeVisible();
  await outro.reload();
  await expect(outro).toHaveURL(/\/entrar$/);
});
