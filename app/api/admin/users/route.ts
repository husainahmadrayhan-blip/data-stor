import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers } from "@/database/schema";
import { getCurrentUser } from "@/lib/auth";
export const runtime="nodejs";
export async function GET(){ const me=await getCurrentUser(); if(!me||me.role!=="admin") return NextResponse.json({error:"Admin access required"},{status:403}); const users=await db.select({id:appUsers.id,username:appUsers.username,role:appUsers.role,approved:appUsers.approved,createdAt:appUsers.createdAt,lastLoginAt:appUsers.lastLoginAt}).from(appUsers).orderBy(asc(appUsers.createdAt)); return NextResponse.json({users},{headers:{"Cache-Control":"no-store"}}); }
