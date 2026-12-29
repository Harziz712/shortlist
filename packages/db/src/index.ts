import path from "node:path";
import { mkdirSync } from "node:fs";
import { drizzle as pgliteDrizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

export * from "./schema";
export type Db = PgliteDatabase<typeof schema>;

/**
 * Development: Postgres embedded in the app, stored in a local folder.
 * Production: set DATABASE_URL to a hosted Postgres. Same schema, same queries.
 */
async function connect(root: string): Promise<Db> {
  const migrationsFolder = path.join(root, "packages/db/migrations");
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const db = drizzle(new Pool({ connectionString: process.env.DATABASE_URL }), { schema });
    await migrate(db, { migrationsFolder });
    return db as unknown as Db;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = path.join(root, process.env.DATA_DIR ?? ".data", "db");
  mkdirSync(dir, { recursive: true });
  const db = pgliteDrizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder });
  return db;
}

const globals = globalThis as typeof globalThis & { __shortlistDb?: Promise<Db> };

/** One connection per process, kept across hot reloads. */
export function getDb(root: string): Promise<Db> {
  globals.__shortlistDb ??= connect(root).catch((error) => {
    globals.__shortlistDb = undefined;
    throw error;
  });
  return globals.__shortlistDb;
}
