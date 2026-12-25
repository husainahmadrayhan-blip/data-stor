import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saasPackages, saasServices } from "@/database/schema";
import { isSameOriginJsonRequest } from "@/lib/wallet";

export const runtime = "nodejs";
export async function GET() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const packages = await db.select({ id: saasPackages.id, serviceId: saasPackages.serviceId, serviceName: saasServices.name,
    serviceKey: saasServices.serviceKey, name: saasPackages.name, price: saasPackages.price,
    durationDays: saasPackages.durationDays, quotaLimit: saasPackages.quotaLimit, enabled: saasPackages.enabled })
    .from(saasPackages).innerJoin(saasServices, eq(saasPackages.serviceId, saasServices.id))
    .orderBy(asc(saasPackages.serviceId), asc(saasPackages.price));
  const services = await db.select().from(saasServices).orderBy(asc(saasServices.id));
  return NextResponse.json({ packages, services }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: NextRequest) {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "সঠিক তথ্য দিন।" }, { status: 400 }); }
  const x = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const serviceId = Number(x.serviceId), price = Number(x.price), durationDays = Number(x.durationDays), quotaLimit = Number(x.quotaLimit);
  const name = typeof x.name === "string" ? x.name.trim().slice(0, 100) : "";
  if (![serviceId, price, durationDays, quotaLimit].every(Number.isSafeInteger) || serviceId < 1 || price < 1 || price > 10000000 || durationDays < 1 || durationDays > 3650 || quotaLimit < 1 || quotaLimit > 10000000 || !name)
    return NextResponse.json({ error: "প্যাকেজের নাম, সার্ভিস, মূল্য, মেয়াদ ও ব্যবহারসীমা সঠিকভাবে দিন।" }, { status: 400 });
  try {
    const [service] = await db.select({ id: saasServices.id }).from(saasServices).where(eq(saasServices.id, serviceId)).limit(1);
    if (!service) return NextResponse.json({ error: "সার্ভিস পাওয়া যায়নি।" }, { status: 404 });
    const [created] = await db.insert(saasPackages).values({ serviceId, name, price, durationDays, quotaLimit }).returning({ id: saasPackages.id });
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") return NextResponse.json({ error: "এই সার্ভিসে একই নামের প্যাকেজ আছে।" }, { status: 409 });
    return NextResponse.json({ error: "প্যাকেজ তৈরি করা যায়নি।" }, { status: 503 });
  }
}
