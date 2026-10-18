import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUsers, recordUnlocks } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const rows = await db.select({
      id: recordUnlocks.id,
      username: appUsers.username,
      recordId: recordUnlocks.recordId,
      transactionId: recordUnlocks.transactionId,
      price: recordUnlocks.price,
      createdAt: recordUnlocks.createdAt,
    }).from(recordUnlocks)
      .innerJoin(appUsers, eq(recordUnlocks.userId, appUsers.id))
      .orderBy(desc(recordUnlocks.createdAt))
      .limit(200);
    return NextResponse.json({ unlocks: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "আনলক ইতিহাস লোড করা যায়নি।" }, { status: 503 });
  }
}
