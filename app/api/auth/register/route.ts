import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers, wallets } from "@/database/schema";
export const runtime = "nodejs";
export async function POST(req:NextRequest){
 try { const {username,password}=await req.json();
  if(typeof username!=="string"||!/^[a-zA-Z0-9_.-]{3,40}$/.test(username.trim())||typeof password!=="string"||password.length<12) return NextResponse.json({error:"ইউজারনেম ৩–৪০ অক্ষর; পাসওয়ার্ড কমপক্ষে ১২ অক্ষরের হতে হবে।"},{status:400});
  const usernameValue = username.trim();
  const passwordHash = await bcrypt.hash(password,12);
  const created = await db.transaction(async (tx) => {
    const [user] = await tx.insert(appUsers).values({username:usernameValue,passwordHash,role:"user",approved:false,accountStatus:"pending"}).onConflictDoNothing({target:appUsers.username}).returning({id:appUsers.id});
    if (!user) return false;
    await tx.insert(wallets).values({userId:user.id});
    return true;
  });
  if (!created) return NextResponse.json({error:"এই ইউজারনেম আগে থেকেই আছে।"},{status:409});
  return NextResponse.json({ok:true,message:"রেজিস্ট্রেশন হয়েছে। Admin অনুমোদন দিলে লগইন করতে পারবে।"},{status:201});
 } catch { return NextResponse.json({error:"রেজিস্ট্রেশন করা যায়নি। Database setup পরীক্ষা করুন।"},{status:503}); }
}
