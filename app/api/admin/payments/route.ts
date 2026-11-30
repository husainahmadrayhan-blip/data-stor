import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUsers, paymentRequests } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const rows = await db.select({
      id: paymentRequests.id,
      userId: paymentRequests.userId,
      username: appUsers.username,
      paymentNumber: paymentRequests.paymentNumber,
      senderNumber: paymentRequests.senderNumber,
      trxId: paymentRequests.trxId,
      amount: paymentRequests.amount,
      status: paymentRequests.status,
      adminNote: paymentRequests.adminNote,
      createdAt: paymentRequests.createdAt,
      reviewedAt: paymentRequests.reviewedAt,
    }).from(paymentRequests)
      .innerJoin(appUsers, eq(paymentRequests.userId, appUsers.id))
      .orderBy(desc(paymentRequests.createdAt))
      .limit(200);

    return NextResponse.json({ payments: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "পেমেন্ট অনুরোধের তালিকা লোড করা যায়নি।" }, { status: 503 });
  }
}
