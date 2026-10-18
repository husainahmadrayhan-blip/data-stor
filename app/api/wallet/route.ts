import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { wallets } from "@/database/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });

  try {
    await db.insert(wallets).values({ userId: user.id }).onConflictDoNothing({ target: wallets.userId });
    const [wallet] = await db.select({ id: wallets.id, balance: wallets.balance, updatedAt: wallets.updatedAt })
      .from(wallets).where(eq(wallets.userId, user.id)).limit(1);
    if (!wallet) throw new Error("Wallet row missing after initialization");
    return NextResponse.json({ balance: wallet.balance, updatedAt: wallet.updatedAt }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "ওয়ালেট সেবা এখন পাওয়া যাচ্ছে না।" }, { status: 503 });
  }
}
