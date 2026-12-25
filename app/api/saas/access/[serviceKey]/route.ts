import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sqlClient } from "@/lib/db";
import { isSameOriginJsonRequest } from "@/lib/wallet";

export const runtime = "nodejs";
const allowed = new Set(["v59", "make", "whatsapp_bot"]);
export async function GET(_request: NextRequest,{params}:{params:Promise<{serviceKey:string}>}){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"লগইন প্রয়োজন।"},{status:401});
 const {serviceKey}=await params;if(!allowed.has(serviceKey))return NextResponse.json({error:"সার্ভিস পাওয়া যায়নি।"},{status:404});
 try{
  const rows=await sqlClient<{status:string;quota_limit:number;usage_count:number;expires_at:Date;package_name:string}[]>\`
   SELECT ss.status,ss.quota_limit,ss.usage_count,ss.expires_at,sp.name AS package_name
   FROM saas_subscriptions ss JOIN saas_services svc ON svc.id=ss.service_id
   JOIN saas_packages sp ON sp.id=ss.package_id
   WHERE ss.user_id=${user.id} AND svc.service_key=${serviceKey}
   ORDER BY ss.created_at DESC LIMIT 1
  \`;
  const s=rows[0];const active=!!s&&s.status==="active"&&new Date(s.expires_at).getTime()>Date.now()&&s.usage_count<s.quota_limit;
  return NextResponse.json({serviceKey,active,subscription:s?{status:s.status,packageName:s.package_name,usage:s.usage_count,quota:s.quota_limit,expiresAt:s.expires_at}:null},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"সার্ভিস Access যাচাই করা যায়নি।"},{status:503});}
}
export async function POST(request:NextRequest,{params}:{params:Promise<{serviceKey:string}>}){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"লগইন প্রয়োজন।"},{status:401});
 if(!isSameOriginJsonRequest(request))return NextResponse.json({error:"অবৈধ অনুরোধ।"},{status:403});
 const {serviceKey}=await params;if(!allowed.has(serviceKey))return NextResponse.json({error:"সার্ভিস পাওয়া যায়নি।"},{status:404});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"সঠিক তথ্য দিন।"},{status:400});}
 const x=(body&&typeof body==="object"?body:{}) as Record<string,unknown>;
 const requestKey=typeof x.requestKey==="string"?x.requestKey.trim():"";
 if(!/^[A-Za-z0-9_-]{12,100}$/.test(requestKey))return NextResponse.json({error:"একটি unique requestKey দিন।"},{status:400});
 try{
  const result=await sqlClient.begin(async tx=>{
   const [sub]=await tx<{id:number;quota_limit:number;usage_count:number}[]>\`
    SELECT ss.id,ss.quota_limit,ss.usage_count FROM saas_subscriptions ss
    JOIN saas_services svc ON svc.id=ss.service_id
    WHERE ss.user_id=${user.id} AND svc.service_key=${serviceKey} AND ss.status='active'
      AND ss.starts_at<=NOW() AND ss.expires_at>NOW() AND ss.usage_count<ss.quota_limit
    ORDER BY ss.created_at DESC LIMIT 1 FOR UPDATE OF ss
   \`;
   if(!sub)return {kind:"inactive"};
   const [event]=await tx<{id:number}[]>\`INSERT INTO saas_usage_events(user_id,service_id,subscription_id,request_key)
     SELECT ${user.id},svc.id,${sub.id},${requestKey} FROM saas_services svc WHERE svc.service_key=${serviceKey}
     ON CONFLICT(request_key) DO NOTHING RETURNING id\`;
   if(!event)return {kind:"duplicate"};
   const [updated]=await tx<{usage_count:number}[]>\`UPDATE saas_subscriptions SET usage_count=usage_count+1 WHERE id=${sub.id} AND usage_count<quota_limit RETURNING usage_count\`;
   if(!updated)throw new Error("QUOTA_UPDATE_FAILED");
   return {kind:"ok",remaining:sub.quota_limit-updated.usage_count};
  });
  if(result.kind==="inactive")return NextResponse.json({error:"সক্রিয় Subscription নেই বা Usage Limit শেষ।"},{status:403});
  if(result.kind==="duplicate")return NextResponse.json({error:"এই Request ইতিমধ্যে গণনা হয়েছে।"},{status:409});
  return NextResponse.json({ok:true,remaining:result.remaining});
 }catch{return NextResponse.json({error:"Usage গণনা করা যায়নি।"},{status:503});}
}
