/**
 * Applies pending Drizzle migrations from ./drizzle to DATABASE_URL.
 * Usage: npm run db:migrate
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const db = drizzle(client);
    const started = Date.now();
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log(`✔ migrations applied (${Date.now() - started} ms)`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("✖ migration failed:", err);
  process.exit(1);
});
