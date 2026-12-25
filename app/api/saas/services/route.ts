import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saasPackages, saasServices } from "@/database/schema";
export const runtime = "nodejs";
export async function GET(){
 const user=await getCurrentUser();
 if(!user)return NextResponse.json({error:"লগইন প্রয়োজন।"},{status:401});
 try{
  const services=await db.select().from(saasServices).where(eq(saasServices.enabled,true)).orderBy(asc(saasServices.id));
  const packages=await db.select({id:saasPackages.id,serviceId:saasPackages.serviceId,name:saasPackages.name,price:saasPackages.price,durationDays:saasPackages.durationDays,quotaLimit:saasPackages.quotaLimit})
   .from(saasPackages).innerJoin(saasServices,eq(saasPackages.serviceId,saasServices.id))
   .where(eq(saasPackages.enabled,true)).orderBy(asc(saasPackages.price));
  return NextResponse.json({services,packages},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"সার্ভিস তালিকা লোড করা যায়নি।"},{status:503});}
}
