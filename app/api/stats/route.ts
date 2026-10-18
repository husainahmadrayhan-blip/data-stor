import { getCurrentUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { birthRecords } from "@/database/schema";
export const runtime = "nodejs";
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const [row] = await db.select({ total: sql<number>`count(*)::int`, male: sql<number>`count(*) filter (where lower(${birthRecords.gender}) = 'male')::int`, female: sql<number>`count(*) filter (where lower(${birthRecords.gender}) = 'female')::int`, other: sql<number>`count(*) filter (where lower(${birthRecords.gender}) not in ('male','female'))::int` }).from(birthRecords);
    return NextResponse.json(row ?? { total: 0, male: 0, female: 0, other: 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Database unavailable. Configure DATABASE_URL and import the CSV." }, { status: 503 }); }
}
