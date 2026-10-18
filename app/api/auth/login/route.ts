import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers } from "@/database/schema";
import { createSession } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
 let stage = "request parsing";
 try {
  const { username, password } = await req.json();
  if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) return NextResponse.json({error:"ইউজারনেম ও পাসওয়ার্ড দিন।"},{status:400});
  const u = username.trim();
  const isAdmin = !!process.env.ADMIN_USERNAME && !!process.env.ADMIN_PASSWORD && u === process.env.ADMIN_USERNAME && password === process.env.ADMIN_PASSWORD;
  stage = "user lookup";
  let user = (await db.select().from(appUsers).where(eq(appUsers.username,u)).limit(1))[0];
  if (isAdmin && !user) {
    stage = "bootstrap admin creation";
    const [created] = await db.insert(appUsers).values({username:u,passwordHash:await bcrypt.hash(password,12),role:"admin",approved:true,accountStatus:"approved"}).returning(); user=created;
  } else if (isAdmin && user && user.role !== "admin") {
    return NextResponse.json({error:"Admin username is already assigned to a non-admin account. Contact the database administrator."},{status:409});
  }
  stage = "password verification";
  if (!user || !(isAdmin || await bcrypt.compare(password,user.passwordHash))) return NextResponse.json({error:"ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।"},{status:401});
  if (user.role !== "admin" && (!user.approved || user.accountStatus !== "approved")) {
    const message = user.accountStatus === "rejected" ? "তোমার অ্যাকাউন্টের অনুরোধ প্রত্যাখ্যান করা হয়েছে।" : user.accountStatus === "suspended" ? "তোমার অ্যাকাউন্ট সাময়িকভাবে স্থগিত।" : "তোমার অ্যাকাউন্ট এখনো Admin অনুমোদন করেননি।";
    return NextResponse.json({error:message},{status:403});
  }
  if (user.role === "admin" && (!user.approved || user.accountStatus !== "approved")) {
    stage = "admin status update";
    await db.update(appUsers).set({approved:true,accountStatus:"approved"}).where(eq(appUsers.id,user.id));
  }
  stage = "login timestamp update";
  await db.update(appUsers).set({lastLoginAt:new Date()}).where(eq(appUsers.id,user.id));
  stage = "session creation";
  await createSession(user.id);
  return NextResponse.json({ok:true,role:user.role,username:user.username});
 } catch (error) {
  const code = typeof error === "object" && error !== null && "code" in error &&
    typeof error.code === "string" && /^[0-9A-Z]{5}$/.test(error.code)
    ? error.code
    : undefined;
  console.error("Login service failed.", {stage, code});
  return NextResponse.json({error:"Login service unavailable. Database setup পরীক্ষা করুন।"},{status:503});
 }
}
