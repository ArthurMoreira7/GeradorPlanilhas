import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "@/db";

// Cada arquivo de teste ganha um banco próprio, então podem rodar em paralelo.
process.env.DATABASE_URL = `file:${join(mkdtempSync(join(tmpdir(), "uniautos-")), "teste.db")}`;
await migrate(db(), { migrationsFolder: "drizzle" });
