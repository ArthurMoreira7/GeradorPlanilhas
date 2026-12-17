import { defineConfig, devices } from "@playwright/test";

const PORTA = 3210;

// Roda contra a versão de produção, com um banco descartável.
const env = {
  DATABASE_URL: "file:./test-results/banco/e2e.db",
  USUARIO_NOME: "Maria",
  USUARIO_LOGIN: "maria",
  USUARIO_SENHA: "senha-de-teste",
};

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results/saida",
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: {
    command: `npm run db:migrar && npm run usuario:criar && npm run start -- -p ${PORTA}`,
    url: `http://localhost:${PORTA}/entrar`,
    env,
  },
});
