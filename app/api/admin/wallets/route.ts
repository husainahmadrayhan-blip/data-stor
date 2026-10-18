import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUsers, wallets } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const rows = await db.select({
      userId: appUsers.id,
      username: appUsers.username,
      status: appUsers.accountStatus,
      balance: wallets.balance,
      updatedAt: wallets.updatedAt,
    }).from(appUsers)
      .leftJoin(wallets, eq(wallets.userId, appUsers.id))
      .where(eq(appUsers.role, "user"))
      .orderBy(asc(appUsers.username))
      .limit(500);
    return NextResponse.json({ wallets: rows.map((row) => ({ ...row, balance: row.balance ?? 0 })) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "ওয়ালেট তালিকা লোড করা যায়নি।" }, { status: 503 });
  }
}
