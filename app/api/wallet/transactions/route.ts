import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { wallets, walletTransactions } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });

  try {
    const rows = await db.select({
      id: walletTransactions.id,
      type: walletTransactions.type,
      amount: walletTransactions.amount,
      balanceBefore: walletTransactions.balanceBefore,
      balanceAfter: walletTransactions.balanceAfter,
      reason: walletTransactions.reason,
      createdAt: walletTransactions.createdAt,
    }).from(walletTransactions)
      .innerJoin(wallets, eq(walletTransactions.walletId, wallets.id))
      .where(eq(wallets.userId, user.id))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(100);
    return NextResponse.json({ transactions: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "লেনদেনের ইতিহাস লোড করা যায়নি।" }, { status: 503 });
  }
}
