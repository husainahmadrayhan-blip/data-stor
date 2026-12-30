import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers } from "@/database/schema";

export async function getPlatformUser() {
  const h = await headers();
  const suppliedKey = h.get("x-platform-gateway-key") || "";
  const expectedKey = process.env.PLATFORM_INTERNAL_KEY || "";
  if (!expectedKey || suppliedKey.length !== expectedKey.length ||
      !Buffer.from(suppliedKey).equals(Buffer.from(expectedKey))) return null;

  const rawId = h.get("x-platform-user-id") || "";
  if (!/^\d{1,10}$/.test(rawId)) return null;
  const platformUserId = Number(rawId);
  if (!Number.isSafeInteger(platformUserId) || platformUserId < 1) return null;
  const role = h.get("x-platform-user-role") === "admin" ? "admin" : "user";

  let user = (await db.select().from(appUsers).where(eq(appUsers.platformUserId, platformUserId)).limit(1))[0];
  if (!user) {
    try {
      const [created] = await db.insert(appUsers).values({
        username: "platform_" + platformUserId,
        passwordHash: randomBytes(48).toString("hex"),
        platformUserId,
        role,
        approved: true,
        accountStatus: "approved",
      }).returning();
      user = created;
    } catch {
      user = (await db.select().from(appUsers).where(eq(appUsers.platformUserId, platformUserId)).limit(1))[0];
    }
  }
  if (!user) return null;
  if (user.role !== role || !user.approved || user.accountStatus !== "approved") {
    const [updated] = await db.update(appUsers).set({
      role, approved: true, accountStatus: "approved", lastLoginAt: new Date()
    }).where(eq(appUsers.id, user.id)).returning();
    user = updated;
  } else {
    await db.update(appUsers).set({ lastLoginAt: new Date() }).where(eq(appUsers.id, user.id));
  }
  return { id: user.id, username: user.username, role, approved: true, accountStatus: "approved", platformUserId };
}
