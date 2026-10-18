import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is missing. Configure .env.local first.");
const globalForDb = globalThis as unknown as { sqlClient?: ReturnType<typeof postgres> };
const client = globalForDb.sqlClient ?? postgres(connectionString, { max: 5, idle_timeout: 20, connect_timeout: 15, prepare: false });
if (process.env.NODE_ENV !== "production") globalForDb.sqlClient = client;
export const db = drizzle(client);
export const sqlClient = client;
