import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUsers, recordUnlocks, walletTransactions, wallets } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const [users] = await db.select({
      total: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) filter (where ${appUsers.accountStatus} = 'pending')::int`,
      approved: sql<number>`count(*) filter (where ${appUsers.accountStatus} = 'approved')::int`,
      rejected: sql<number>`count(*) filter (where ${appUsers.accountStatus} = 'rejected')::int`,
      suspended: sql<number>`count(*) filter (where ${appUsers.accountStatus} = 'suspended')::int`,
    }).from(appUsers).where(sql`${appUsers.role} = 'user'`);
    const [unlockCount] = await db.select({ total: sql<number>`count(*)::int` }).from(recordUnlocks);
    const [credits] = await db.select({ total: sql<number>`coalesce(sum(${walletTransactions.amount}), 0)::int` })
      .from(walletTransactions).where(sql`${walletTransactions.type} = 'CREDIT'`);
    const [debits] = await db.select({ total: sql<number>`coalesce(sum(${walletTransactions.amount}), 0)::int` })
      .from(walletTransactions).where(sql`${walletTransactions.type} = 'DEBIT'`);
    const recentTransactions = await db.select({
      id: walletTransactions.id,
      type: walletTransactions.type,
      amount: walletTransactions.amount,
      reason: walletTransactions.reason,
      createdAt: walletTransactions.createdAt,
      username: appUsers.username,
    }).from(walletTransactions)
      .innerJoin(wallets, sql`${walletTransactions.walletId} = ${wallets.id}`)
      .innerJoin(appUsers, sql`${wallets.userId} = ${appUsers.id}`)
      .orderBy(sql`${walletTransactions.createdAt} DESC`)
      .limit(8);
    return NextResponse.json({
      users,
      totalUnlocks: unlockCount?.total ?? 0,
      totalCredits: credits?.total ?? 0,
      totalDebits: debits?.total ?? 0,
      recentTransactions,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "অ্যাডমিন ড্যাশবোর্ড লোড করা যায়নি।" }, { status: 503 });
  }
}
