import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { adminAuditLogs, appUsers } from "@/database/schema";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const events = await db.select({
      id: adminAuditLogs.id,
      admin: appUsers.username,
      targetUserId: adminAuditLogs.targetUserId,
      action: adminAuditLogs.action,
      oldStatus: adminAuditLogs.oldStatus,
      newStatus: adminAuditLogs.newStatus,
      createdAt: adminAuditLogs.createdAt,
    }).from(adminAuditLogs)
      .innerJoin(appUsers, eq(adminAuditLogs.adminId, appUsers.id))
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(200);
    return NextResponse.json({ events }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "অ্যাডমিন অডিট ইতিহাস লোড করা যায়নি।" }, { status: 503 });
  }
}
