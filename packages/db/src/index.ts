import path from "node:path";
import { mkdirSync } from "node:fs";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";
import { SUPABASE_CA } from "./supabase-ca";

export * from "./schema";
export type Db = PgliteDatabase<typeof schema>;

/** Set by Supabase's Vercel integration, or by hand as DATABASE_URL. */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

/** Always encrypted, and verified against the public CAs plus Supabase's own. Plain text only on this computer. */
export async function poolFor(url: string, max: number) {
  const { Pool } = await import("pg");
  const { rootCertificates } = await import("node:tls");
  const parsed = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  for (const key of [...parsed.searchParams.keys()]) if (/^ssl|^supa$|^pgbouncer$/.test(key)) parsed.searchParams.delete(key);
  return new Pool({ connectionString: parsed.toString(), max, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, ssl: local ? false : { ca: [...rootCertificates, ...SUPABASE_CA] } });
}

async function connect(root: string): Promise<Db> {
  const url = databaseUrl();
  if (url) {
    // Tables are created at deploy time by scripts/migrate.ts, never while serving someone.
    const { drizzle } = await import("drizzle-orm/node-postgres");
    return drizzle(await poolFor(url, 5), { schema }) as unknown as Db;
  }
  if (process.env.NODE_ENV === "production" && !process.env.LANDORO_LOCAL) throw new Error("No database is connected.");
  // On your own computer: Postgres built into the app, saved in a local folder.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = path.join(root, process.env.DATA_DIR ?? ".data", "db");
  mkdirSync(dir, { recursive: true });
  const db = drizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder: path.join(root, "packages/db/migrations") });
  return db;
}

const globals = globalThis as typeof globalThis & { __landoroDb?: Promise<Db> };

/** One connection pool per process, kept across hot reloads. */
export function getDb(root: string): Promise<Db> {
  globals.__landoroDb ??= connect(root).catch((error) => {
    globals.__landoroDb = undefined;
    throw error;
  });
  return globals.__landoroDb;
}
