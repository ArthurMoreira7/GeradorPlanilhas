# Uniautos

Controle de caixa da Uniautos: registra receitas e despesas, mostra o saldo e gera a planilha do mês ou do ano em Excel.

Aplicação full-stack em TypeScript, com Next.js, Drizzle e SQLite. As decisões do projeto estão em [DECISOES.md](DECISOES.md).

## Rodar no computador

Precisa do Node.js 22 ou mais novo.

```bash
npm install
npm run db:migrar       # cria o banco em dados/uniautos.db
npm run usuario:criar   # pergunta nome, login e senha
npm run dev             # http://localhost:3000
```

O primeiro usuário é criado pelo terminal. Depois disso, quem já entrou cadastra as outras pessoas, troca a própria senha e remove acessos na página **Usuários**. Não existe cadastro aberto na tela de login: todo usuário vê o caixa inteiro.

Se alguém esquecer a senha, rode `npm run usuario:criar` de novo com o mesmo login para definir uma nova.

## Trazer os dados do sistema antigo

Os lançamentos antigos estão só no navegador em que foram digitados.

1. Nesse navegador, abra o sistema antigo e clique em **Gerar Planilha**.
2. No sistema novo, clique em **Importar planilha** e escolha o arquivo.

Importar o mesmo arquivo de novo não duplica nada. Só apague os dados antigos depois de conferir os totais.

## Colocar na internet

Um caminho possível é a Vercel para a aplicação e o Turso para o banco:

1. Crie um banco no [Turso](https://turso.tech) e copie a URL e o token.
2. Importe este repositório na [Vercel](https://vercel.com) e configure `DATABASE_URL` e `DATABASE_AUTH_TOKEN`.
3. Publique. As migrações rodam sozinhas antes do build.
4. Crie o usuário a partir do seu computador, com as mesmas variáveis em um arquivo `.env`.

O `.env` não vai para o Git. Enquanto ele existir, os comandos no seu computador usam o banco de produção.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes das regras, do banco e da planilha |
| `npm run build && npm run test:e2e` | Testes no navegador (usa o Google Chrome instalado) |
| `npm run tipos` | Confere os tipos |
| `npm run lint` | Confere o código |
| `npm run db:gerar` | Gera uma migração depois de mudar `src/db/schema.ts` |

## Onde fica cada coisa

```
src/app/          páginas, Server Actions e a rota que entrega a planilha
src/components/   interface
src/lib/          regras puras: dinheiro, datas, período, validação
src/server/       login, lançamentos, leitura e geração de planilhas
src/db/           tabelas e conexão
drizzle/          migrações do banco
tests/            unidade, integração e navegador
```
