import dotenv from "dotenv";
import { defineConfig } from "drizzle-kit";

// Drizzle Kit does not automatically load .env.local. Load it explicitly for local commands.
dotenv.config({ path: ".env.local" });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Create .env.local from .env.example and set DATABASE_URL.");
}

export default defineConfig({
  schema: "./database/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL },
});
