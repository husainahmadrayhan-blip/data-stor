import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers } from "@/database/schema";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  if (me.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  try {
    const users = await db.select({
      id: appUsers.id,
      username: appUsers.username,
      role: appUsers.role,
      approved: appUsers.approved,
      status: appUsers.accountStatus,
      createdAt: appUsers.createdAt,
      lastLoginAt: appUsers.lastLoginAt,
    }).from(appUsers).where(eq(appUsers.role, "user")).orderBy(asc(appUsers.createdAt));
    return NextResponse.json({ users }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "ইউজার তালিকা লোড করা যায়নি।" }, { status: 503 });
  }
}
