// Creates or updates the tables. Runs before each production build.
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { databaseUrl, poolFor } from "./src/index";

const url = process.env.DATABASE_URL_DIRECT || process.env.POSTGRES_URL_NON_POOLING || databaseUrl();
if (!url) {
  console.log("No database connected yet, so no tables to update.");
} else {
  const pool = await poolFor(url, 1);
  await migrate(drizzle(pool), { migrationsFolder: path.join(import.meta.dirname, "migrations") });
  await pool.end();
  console.log("Tables are up to date.");
}
