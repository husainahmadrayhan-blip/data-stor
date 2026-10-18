import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUsers, wallets, walletTransactions } from "@/database/schema";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const userIdValue = request.nextUrl.searchParams.get("userId");
    const userId = userIdValue === null ? null : /^[1-9]\d{0,8}$/.test(userIdValue) ? Number(userIdValue) : NaN;
    if (userId !== null && !Number.isSafeInteger(userId)) return NextResponse.json({ error: "ইউজার আইডি সঠিক নয়।" }, { status: 400 });
    const query = db.select({
      id: walletTransactions.id,
      type: walletTransactions.type,
      amount: walletTransactions.amount,
      balanceBefore: walletTransactions.balanceBefore,
      balanceAfter: walletTransactions.balanceAfter,
      reason: walletTransactions.reason,
      createdAt: walletTransactions.createdAt,
      username: appUsers.username,
      createdByAdminId: walletTransactions.createdByAdminId,
    }).from(walletTransactions)
      .innerJoin(wallets, eq(walletTransactions.walletId, wallets.id))
      .innerJoin(appUsers, eq(wallets.userId, appUsers.id))
      .where(userId === null ? undefined : eq(wallets.userId, userId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(200);
    const rows = await query;
    return NextResponse.json({ transactions: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "লেনদেন লোড করা যায়নি।" }, { status: 503 });
  }
}
