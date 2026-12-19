# Decisões do projeto

O que foi decidido na reescrita do Uniautos e por quê. Cada decisão traz a alternativa descartada e, quando existe, o que se perde com a escolha.

## O ponto de partida

O sistema antigo era uma página HTML com React carregado por CDN e os dados no `localStorage`. A ideia era boa e foi mantida: lançar receitas e despesas, ver o saldo e gerar a planilha. Estes problemas guiaram a reescrita:

| Problema no sistema antigo | Consequência | No sistema novo |
| --- | --- | --- |
| O ano de 2026 estava fixo no código | Em 1º de janeiro de 2027 nada mais poderia ser lançado, e só 2026 aparecia | Qualquer mês ou ano |
| Os dados ficavam só no navegador | Limpar o navegador ou trocar de computador apagava tudo | Banco de dados no servidor |
| A senha estava escrita no JavaScript, em um repositório público | Qualquer pessoa podia lê-la | Login no servidor, só com o hash da senha |
| "Hoje" era calculado em UTC | Depois das 21h a data já vinha como amanhã | Data calculada no fuso de São Paulo |
| Valores eram números decimais | Somas como 0,1 + 0,2 acumulam erro | Centavos em números inteiros |
| Na planilha, a data era texto | O Excel não ordenava nem filtrava por período | Data de verdade |
| Não dava para corrigir um lançamento | Era preciso excluir e digitar de novo | Edição |

## Arquitetura

### Next.js, com tela e servidor no mesmo projeto

A tela, as regras e o acesso ao banco ficam em um só projeto TypeScript. O tipo `Lancamento` usado na tabela do banco é o mesmo da tela: se um campo mudar, o compilador aponta o que quebrou.

**Alternativa:** React com Vite e uma API separada em Fastify ou Express. Faz sentido quando outros aplicativos consomem a API. Aqui seriam dois projetos para publicar e manter, sem ganho.

### Server Actions para gravar, rota HTTP para a planilha

Salvar, excluir e importar são funções do servidor chamadas direto pela tela. A planilha é uma rota comum (`/api/planilha`), porque baixar um arquivo é exatamente o que um link faz.

**Cuidado:** Server Actions são endereços públicos. Por isso cada uma confere a sessão e valida os dados, mesmo que a tela já tenha validado.

### SQLite com libSQL

Um caixa de uma empresa tem alguns milhares de linhas por ano, muito abaixo do limite do SQLite. No computador, o banco é um arquivo e não exige instalar nada. Em produção, o mesmo código fala com o Turso, que é SQLite hospedado.

**Alternativa:** PostgreSQL. É a melhor escolha com muitas pessoas gravando ao mesmo tempo, mas exigiria Docker ou um servidor só para desenvolver.

### Drizzle

As consultas são tipadas e continuam parecidas com SQL. As migrações são arquivos `.sql` que dá para ler antes de aplicar.

**Alternativa:** Prisma, que traz uma linguagem própria e uma etapa de geração de código a mais.

### CSS comum, sem Tailwind e sem biblioteca de componentes

São duas telas. Um arquivo CSS com nomes em português resolve, e o `<dialog>` do próprio navegador já cuida do foco e da tecla Esc.

### Código em português

O vocabulário do negócio é "lançamento", "receita" e "despesa". Traduzir no código e destraduzir na tela só criaria confusão.

## Dados

### Dinheiro em centavos inteiros

R$ 180,50 é guardado como `18050`. Números decimais no computador são aproximados, e um caixa não pode ter diferença de um centavo. A conversão para reais só acontece na tela e na planilha.

### Datas como texto `AAAA-MM-DD`

Um lançamento acontece em um dia, não em um instante. Sem hora, não existe fuso horário para deslocar a data. Esse formato também ordena corretamente.

### A mesma regra no formulário e na importação

`regrasLancamento`, em `src/lib/lancamento.ts`, valida os dois caminhos. O banco repete o essencial com `CHECK` (valor maior que zero, tipo e pagamento conhecidos), como última barreira.

### Valor sempre positivo

O tipo diz se o dinheiro entrou ou saiu. Um valor negativo permitiria uma "receita" que diminui o caixa.

### "Resultado" e "Saldo em caixa" são números diferentes

O sistema antigo só mostrava um ano, então os dois coincidiam. Agora o **resultado** é receitas menos despesas do período, e o **saldo em caixa** acumula tudo desde o primeiro lançamento até o fim do período.

## Planilhas

### ExcelJS no lugar do `xlsx`

A versão do `xlsx` publicada no npm parou na 0.18.5, que tem falhas de segurança conhecidas ao ler arquivos, e o sistema novo lê planilhas enviadas. A edição gratuita também não formata células.

**O que se perde:** o ExcelJS recebe poucas atualizações e depende de versões antigas de outros pacotes. O `overrides` do `package.json` força versões corrigidas. Se o ExcelJS for atualizado, vale conferir se o `overrides` ainda é necessário.

### Uma aba por mês

**Resumo** traz os totais e a divisão por forma de pagamento; na planilha do ano, também uma linha por mês com o saldo de cada um. Cada mês tem a sua aba, com uma tabela limpa (filtro, datas e números de verdade) e, ao lado, os totais do mês. Tudo é fórmula, e o saldo anterior de cada mês puxa o saldo do mês anterior: se um valor for corrigido no Excel, os meses seguintes e o Resumo acompanham.

Na planilha do ano, meses sem lançamento não ganham aba, para o arquivo não ter abas vazias; no Resumo eles aparecem zerados. A importação lê todas as abas de meses, então a planilha do ano também volta inteira para o sistema.

A planilha sempre traz o período inteiro, mesmo com filtros ligados na tela. Um relatório incompleto por causa de um filtro esquecido seria um erro difícil de perceber.

### Importação para migrar o sistema antigo

Os dados antigos estão no navegador, fora do alcance do servidor. O sistema antigo já tem o botão "Gerar Planilha", então esse arquivo virou a ponte. O teste usa uma planilha fictícia criada com a mesma biblioteca e o mesmo formato do sistema antigo.

- **Importar duas vezes não duplica.** O sistema compara quantas vezes cada lançamento aparece. Duas lavagens iguais no mesmo dia continuam sendo duas.
- **Linhas com problema não somem em silêncio.** A tela diz o número da linha e o motivo e, quando o arquivo tem várias abas, o mês.
- **Se um lançamento importado for editado**, importar o arquivo original de novo traz a versão antiga de volta como um lançamento a mais, porque os dois já não são iguais.

As planilhas novas também podem ser importadas, então servem de cópia de segurança.

## Segurança

- **Senhas com scrypt**, que já vem no Node. É lento de propósito, para dificultar a tentativa em massa.
- **Sessão no banco, com cookie `HttpOnly`.** O JavaScript da página não lê o cookie, e o banco guarda só o hash do token. Trocar a senha encerra as sessões abertas, o que seria difícil com JWT.
- **Oito tentativas de login a cada 15 minutos**, por login e endereço IP. Contar só por login deixaria um estranho bloquear o acesso de propósito. O IP vem do cabeçalho `x-forwarded-for`, que a Vercel preenche. Em outra hospedagem, confira se o proxy faz o mesmo.
- **Sem cadastro aberto.** O primeiro usuário é criado pelo terminal. Os outros são cadastrados na página Usuários, por quem já entrou. Um cadastro na tela de login deixaria qualquer pessoa na internet ver o caixa.
- **Remover alguém tira o acesso na hora**, porque as sessões dessa pessoa são apagadas junto. Ninguém remove a si mesmo, então sempre sobra alguém que consegue entrar.
- **Trocar a própria senha pede a senha atual.** As sessões nos outros aparelhos são encerradas; a do aparelho em uso continua.
- **Cabeçalhos de segurança:** HTTPS obrigatório (HSTS), proibição de o caixa ser embutido em outro site e de usar câmera, microfone e localização.
- **Todos os usuários veem o mesmo caixa e têm as mesmas permissões.** É o caixa da empresa, não de cada pessoa. O banco registra quem criou cada lançamento.

Os arquivos do sistema antigo, que tinham a senha escrita no código, foram apagados de todo o histórico do Git em dezembro de 2026. Quem copiou o repositório antes disso ainda pode ter a senha, então ela não deve ser reaproveitada em lugar nenhum.

## Interface

### O mundo da oficina

O período aparece em uma placa de carro. "DEZ 2026" tem três letras e quatro números, como a placa brasileira tradicional, e "ANO 2026" também. A fonte Barlow foi inspirada em placas de carro e de estrada.

O alto da página é asfalto, separado do resto por uma faixa tracejada amarela. O saldo em caixa aparece num hodômetro: cada dígito gira até o número certo ao abrir a página e quando um lançamento muda o saldo. É o único movimento que acontece sem a pessoa pedir, e quem pede ao sistema para reduzir animações não o vê.

O amarelo de faixa de estrada só aparece no que se aperta para lançar e na página atual.

### Feita para quem usa todo dia

- Letras e botões grandes, com palavras no lugar de ícones. A exceção são editar e excluir em cada lançamento, que se repetem em toda linha: viraram ícones com o nome escrito para leitores de tela e ao passar o mouse.
- Receita e despesa têm cor e também sinal (+ e −), para não depender só da cor.
- O valor aceita `1.234,56`, `1234,56` ou `80.50`.
- Depois de salvar, a data, o tipo e o pagamento ficam preenchidos, porque é comum lançar vários parecidos.
- Se o lançamento for de outro mês, a tela vai até ele, para não parecer que sumiu.
- Se a internet cair ao salvar, o que foi digitado continua no formulário.
- A busca ignora acentos: "oleo" encontra "Troca de óleo".
- A lista é separada por dia ("Hoje", "Ontem", "quinta, 17/12"), com o total de cada dia.

## Testes

- **Unidade:** dinheiro, datas, período e validação, onde um erro muda o saldo.
- **Integração:** com um SQLite de verdade, não simulado. Cobre login, usuários, totais, importação e planilhas do mês e do ano.
- **Navegador:** o caminho completo, de entrar até baixar a planilha, na versão de produção.

## O que ficou de fora

- **Publicação na internet.** O projeto está preparado para Vercel e Turso, mas foi testado só com o banco local.
- **Cópia de segurança automática.** Por enquanto, a planilha do ano cumpre esse papel.
- **Desfazer exclusão.** Há uma confirmação antes, mas excluir é definitivo.
- **Níveis de acesso.** Qualquer usuário cadastra e remove outros. Se só o dono deve fazer isso, o próximo passo é um papel de administrador.
- **Recuperar senha esquecida pela tela.** Sem e-mail cadastrado, é feita com `npm run usuario:criar`.
- **Gráficos, clientes e estoque.** O pedido era manter a mesma ideia; dá para crescer a partir daqui.
