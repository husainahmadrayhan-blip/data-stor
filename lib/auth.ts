import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { eq, and, gt } from "drizzle-orm";
import { db } from "@/lib/db";
import { appSessions, appUsers } from "@/database/schema";
import { getPlatformUser } from "@/lib/platform-auth";

export const COOKIE_NAME = "brn_session";
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(appSessions).values({ id: hashToken(token), userId, expiresAt });
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
}
export async function getCurrentUser() {
  return await getPlatformUser();
}
export async function requireUser() { return await getCurrentUser(); }
export async function clearSession() {
  const jar = await cookies(); const token = jar.get(COOKIE_NAME)?.value;
  if (token) await db.delete(appSessions).where(eq(appSessions.id, hashToken(token)));
  jar.delete(COOKIE_NAME);
}
