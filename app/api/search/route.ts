import { getCurrentUser } from "@/lib/auth";
import { normalizeDob } from "@/lib/date";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { birthRecords, recordUnlocks } from "@/database/schema";
import { hasRegistrationNumberSearchParam } from "@/lib/search";
import { presentSearchRecord } from "@/lib/wallet";
import { getCentralDataStorePriceBdt } from "@/lib/service-price";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const p = request.nextUrl.searchParams;
  if (hasRegistrationNumberSearchParam(p)) {
    return NextResponse.json({ error: "BRN/BRC দিয়ে অনুসন্ধান করা যাবে না। নাম অথবা জন্মতারিখ ব্যবহার করুন।" }, { status: 400 });
  }
  const dobInput = (p.get("dob") ?? "").trim(); const bn = (p.get("bn") ?? "").trim(); const en = (p.get("en") ?? "").trim(); const gender = (p.get("gender") ?? "all").toLowerCase();
  const page = Math.max(1, Math.min(100000, Number.parseInt(p.get("page") ?? "1", 10) || 1)); const limit = Math.max(10, Math.min(100, Number.parseInt(p.get("limit") ?? "50", 10) || 50));
  if (![dobInput,bn,en].some(Boolean)) return NextResponse.json({ error: "জন্মতারিখ, বাংলা নাম অথবা English Name লিখুন।" }, { status: 400 });
  const conditions: SQL[] = [];
  if (dobInput) {
    const normalizedDob = normalizeDob(dobInput);
    if (!normalizedDob) return NextResponse.json({ error: "জন্মতারিখ YYYY-MM-DD, DD/MM/YYYY অথবা DD-MM-YYYY ফরম্যাটে দিন।" }, { status: 400 });
    conditions.push(eq(birthRecords.dob, normalizedDob));
  }
  if (bn) conditions.push(ilike(birthRecords.nameBn, `%${bn}%`));
  if (en) conditions.push(ilike(birthRecords.nameEn, `%${en}%`));
  if (["male","female","other"].includes(gender)) conditions.push(gender === "other" ? sql`lower(${birthRecords.gender}) not in ('male','female')` : sql`lower(${birthRecords.gender}) = ${gender}`);
  try {
    const where = and(...conditions);
    const [count] = await db.select({ total: sql<number>`count(*)::int` }).from(birthRecords).where(where);
    const rows = await db.select({ id: birthRecords.id, brn: birthRecords.brn, dob: birthRecords.dob, bn: birthRecords.nameBn, en: birthRecords.nameEn, gender: birthRecords.gender }).from(birthRecords).where(where).orderBy(birthRecords.brn).limit(limit).offset((page-1)*limit);
    const unlockedRows = rows.length
      ? await db.select({ recordId: recordUnlocks.recordId }).from(recordUnlocks)
          .where(and(eq(recordUnlocks.userId, user.id), inArray(recordUnlocks.recordId, rows.map((row) => row.id))))
      : [];
    const unlockedIds = new Set(unlockedRows.map((row) => row.recordId));
    const unlockPrice = await getCentralDataStorePriceBdt();
    const results = rows.map((row) => presentSearchRecord(row, unlockedIds.has(row.id), unlockPrice));
    const total = count?.total ?? 0;
    return NextResponse.json({ total, page, limit, pages: Math.ceil(total/limit), results }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Search failed. Database schema ও connection পরীক্ষা করুন।" }, { status: 503 }); }
}
