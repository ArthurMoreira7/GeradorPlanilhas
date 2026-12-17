import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "../src/db";

if (existsSync(".env")) loadEnvFile(".env");
await migrate(db(), { migrationsFolder: "drizzle" });
console.log("Banco de dados atualizado.");
