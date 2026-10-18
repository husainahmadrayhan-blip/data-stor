import dotenv from "dotenv";
import fs from "node:fs/promises";
import postgres from "postgres";

dotenv.config({ path: ".env.local" });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing. Set it in .env.local.");

  const sql = postgres(url, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 15 });

  try {
    const migration = await fs.readFile("database/migrations/0001_wallet_and_unlocks.sql", "utf8");
    await sql.begin(async (tx) => {
      for (const statement of migration.split(";").map((part) => part.trim()).filter(Boolean)) {
        await tx.unsafe(statement);
      }
    });
    console.log("Wallet and unlock migration applied.");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error("Wallet and unlock migration failed.", error);
  process.exitCode = 1;
});
