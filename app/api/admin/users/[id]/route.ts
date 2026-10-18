import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers, appSessions } from "@/database/schema";
import { getCurrentUser } from "@/lib/auth";
export const runtime="nodejs";
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){ const me=await getCurrentUser(); if(!me||me.role!=="admin") return NextResponse.json({error:"Admin access required"},{status:403}); const {id}=await params; const userId=Number(id); if(!Number.isInteger(userId)||userId<1||userId===me.id) return NextResponse.json({error:"Invalid user"},{status:400}); const body=await req.json(); if(typeof body.approved!=="boolean") return NextResponse.json({error:"approved boolean required"},{status:400}); const rows=await db.select({role:appUsers.role}).from(appUsers).where(eq(appUsers.id,userId)).limit(1); if(!rows[0]||rows[0].role==="admin") return NextResponse.json({error:"User not found or cannot modify admin"},{status:404}); await db.update(appUsers).set({approved:body.approved}).where(eq(appUsers.id,userId)); if(!body.approved) await db.delete(appSessions).where(eq(appSessions.userId,userId)); return NextResponse.json({ok:true}); }
