CREATE TABLE `lancamentos` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`descricao` text NOT NULL,
	`valor_centavos` integer NOT NULL,
	`tipo` text NOT NULL,
	`pagamento` text NOT NULL,
	`criado_por` integer,
	`criado_em` integer DEFAULT (unixepoch()) NOT NULL,
	`atualizado_em` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`criado_por`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "valor_positivo" CHECK("lancamentos"."valor_centavos" > 0),
	CONSTRAINT "tipo_valido" CHECK("lancamentos"."tipo" in ('receita', 'despesa')),
	CONSTRAINT "pagamento_valido" CHECK("lancamentos"."pagamento" in ('pix', 'dinheiro', 'cartao'))
);
--> statement-breakpoint
CREATE INDEX `lancamentos_data_idx` ON `lancamentos` (`data`);--> statement-breakpoint
CREATE TABLE `sessoes` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`usuario_id` integer NOT NULL,
	`expira_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tentativas_login` (
	`chave` text PRIMARY KEY NOT NULL,
	`quantidade` integer NOT NULL,
	`expira_em` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`login` text NOT NULL,
	`senha_hash` text NOT NULL,
	`criado_em` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_login_unique` ON `usuarios` (`login`);