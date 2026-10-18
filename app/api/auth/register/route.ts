import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { appUsers } from "@/database/schema";
export const runtime = "nodejs";
export async function POST(req:NextRequest){
 try { const {username,password}=await req.json();
  if(typeof username!=="string"||!/^[a-zA-Z0-9_.-]{3,40}$/.test(username.trim())||typeof password!=="string"||password.length<12) return NextResponse.json({error:"ইউজারনেম ৩–৪০ অক্ষর; পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে।"},{status:400});
  await db.insert(appUsers).values({username:username.trim(),passwordHash:await bcrypt.hash(password,12),role:"user",approved:false});
  return NextResponse.json({ok:true,message:"রেজিস্ট্রেশন হয়েছে। Admin অনুমোদন দিলে লগইন করতে পারবে।"},{status:201});
 } catch(e){ const message=String(e); return NextResponse.json({error:message.includes("unique")?"এই ইউজারনেম আগে থেকেই আছে।":"রেজিস্ট্রেশন করা যায়নি। Database setup পরীক্ষা করুন।"},{status:400}); }
}
