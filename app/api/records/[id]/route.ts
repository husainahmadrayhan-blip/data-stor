import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { birthRecords, recordUnlocks } from "@/database/schema";
import { parseRecordId } from "@/lib/wallet";

export const runtime = "nodejs";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  const recordId = parseRecordId((await params).id);
  if (!recordId) return NextResponse.json({ error: "রেকর্ড আইডি সঠিক নয়।" }, { status: 400 });

  try {
    const [row] = await db.select({
      id: birthRecords.id,
      brn: birthRecords.brn,
      dob: birthRecords.dob,
      bn: birthRecords.nameBn,
      en: birthRecords.nameEn,
      gender: birthRecords.gender,
    }).from(recordUnlocks)
      .innerJoin(birthRecords, eq(recordUnlocks.recordId, birthRecords.id))
      .where(and(eq(recordUnlocks.userId, user.id), eq(recordUnlocks.recordId, recordId)))
      .limit(1);
    if (!row) return NextResponse.json({ error: "এই রেকর্ডটি আনলক করা হয়নি।" }, { status: 403 });
    return NextResponse.json({ record: row }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "রেকর্ড লোড করা যায়নি।" }, { status: 503 });
  }
}
