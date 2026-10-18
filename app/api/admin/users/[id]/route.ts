import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminAuditLogs, appUsers, appSessions } from "@/database/schema";
import { getCurrentUser } from "@/lib/auth";
import { isSameOriginJsonRequest } from "@/lib/wallet";

export const runtime = "nodejs";

const statuses = ["approved", "rejected", "suspended"] as const;
type UserStatus = typeof statuses[number];

function isUserStatus(value: unknown): value is UserStatus {
  return typeof value === "string" && statuses.some((status) => status === value);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  if (me.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "Invalid request" }, { status: 403 });

  const id = (await params).id;
  if (!/^[1-9]\d{0,8}$/.test(id)) return NextResponse.json({ error: "Invalid user" }, { status: 400 });
  const userId = Number(id);
  if (!Number.isSafeInteger(userId) || userId === me.id) return NextResponse.json({ error: "Invalid user" }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !("status" in body) || !isUserStatus((body as { status: unknown }).status)) {
    return NextResponse.json({ error: "status must be approved, rejected, or suspended" }, { status: 400 });
  }
  const status = (body as { status: UserStatus }).status;

  try {
    const updateResult = await db.transaction(async (tx) => {
      const [target] = await tx.select({ id: appUsers.id, role: appUsers.role, status: appUsers.accountStatus })
        .from(appUsers).where(eq(appUsers.id, userId)).for("update").limit(1);
      if (!target || target.role !== "user") return false;
      await tx.update(appUsers).set({
        accountStatus: status,
        approved: status === "approved",
      }).where(eq(appUsers.id, userId));
      if (status !== "approved") await tx.delete(appSessions).where(eq(appSessions.userId, userId));
      if (target.status !== status) {
        await tx.insert(adminAuditLogs).values({
          adminId: me.id,
          targetUserId: userId,
          action: "ACCOUNT_STATUS_CHANGED",
          oldStatus: target.status,
          newStatus: status,
        });
      }
      return true;
    });
    if (!updateResult) return NextResponse.json({ error: "User not found or cannot modify admin" }, { status: 404 });
    return NextResponse.json({ ok: true, status });
  } catch {
    return NextResponse.json({ error: "User status could not be updated." }, { status: 503 });
  }
}
