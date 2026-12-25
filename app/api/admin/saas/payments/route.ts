import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUsers, saasPackages, saasPaymentRequests, saasServices } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const payments = await db.select({
      id: saasPaymentRequests.id,
      username: appUsers.username,
      serviceName: saasServices.name,
      packageName: saasPackages.name,
      senderNumber: saasPaymentRequests.senderNumber,
      trxId: saasPaymentRequests.trxId,
      amount: saasPaymentRequests.amount,
      status: saasPaymentRequests.status,
      adminNote: saasPaymentRequests.adminNote,
      createdAt: saasPaymentRequests.createdAt,
    }).from(saasPaymentRequests)
      .innerJoin(appUsers, eq(saasPaymentRequests.userId, appUsers.id))
      .innerJoin(saasServices, eq(saasPaymentRequests.serviceId, saasServices.id))
      .innerJoin(saasPackages, eq(saasPaymentRequests.packageId, saasPackages.id))
      .orderBy(desc(saasPaymentRequests.createdAt))
      .limit(200);

    return NextResponse.json({ payments }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "পেমেন্ট তালিকা লোড করা যায়নি।" }, { status: 503 });
  }
}
