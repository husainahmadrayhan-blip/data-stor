import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saasPackages, saasPaymentRequests, saasServices, saasSubscriptions } from "@/database/schema";
import { isSameOriginJsonRequest } from "@/lib/wallet";

export const runtime = "nodejs";
const RECEIVER = process.env.SAAS_PAYMENT_RECEIVER || process.env.PAYMENT_RECEIVER_NUMBER || "";\nconst QR_URL = process.env.NEXT_PUBLIC_SAAS_PAYMENT_QR_URL || "";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  try {
    const requests = await db.select({
      id: saasPaymentRequests.id, trxId: saasPaymentRequests.trxId, amount: saasPaymentRequests.amount,
      status: saasPaymentRequests.status, adminNote: saasPaymentRequests.adminNote, createdAt: saasPaymentRequests.createdAt,
      serviceName: saasServices.name, packageName: saasPackages.name,
    }).from(saasPaymentRequests)
      .innerJoin(saasServices, eq(saasPaymentRequests.serviceId, saasServices.id))
      .innerJoin(saasPackages, eq(saasPaymentRequests.packageId, saasPackages.id))
      .where(eq(saasPaymentRequests.userId, user.id)).orderBy(desc(saasPaymentRequests.createdAt)).limit(50);
    return NextResponse.json({ requests, paymentNumber: RECEIVER || null, paymentQrUrl: QR_URL || null }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "পেমেন্ট তথ্য লোড করা যায়নি।" }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  if (user.accountStatus !== "approved") return NextResponse.json({ error: "অনুমোদিত অ্যাকাউন্ট প্রয়োজন।" }, { status: 403 });\n  if (!RECEIVER) return NextResponse.json({ error: "Admin এখনো পেমেন্ট নম্বর কনফিগার করেননি।" }, { status: 503 });
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "সঠিক তথ্য দিন।" }, { status: 400 }); }
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const packageId = Number(input.packageId);
  const senderNumber = typeof input.senderNumber === "string" ? input.senderNumber.replace(/\D/g, "") : "";
  const trxId = typeof input.trxId === "string" ? input.trxId.trim().toUpperCase() : "";
  if (!Number.isSafeInteger(packageId) || packageId < 1 || !/^01[3-9]\d{8}$/.test(senderNumber) || !/^[A-Z0-9-]{6,40}$/.test(trxId))
    return NextResponse.json({ error: "Package, ১১ সংখ্যার প্রেরক নম্বর ও Transaction ID দিন।" }, { status: 400 });
  try {
    const result = await db.transaction(async (tx) => {
      const [pkg] = await tx.select().from(saasPackages).where(and(eq(saasPackages.id, packageId), eq(saasPackages.enabled, true))).limit(1);
      if (!pkg) return null;
      const [service] = await tx.select().from(saasServices).where(eq(saasServices.id, pkg.serviceId)).limit(1);
      if (!service?.enabled) return null;
      const [sub] = await tx.insert(saasSubscriptions).values({ userId: user.id, serviceId: pkg.serviceId, packageId: pkg.id, status: "pending", quotaLimit: pkg.quotaLimit }).returning({ id: saasSubscriptions.id });
      const [payment] = await tx.insert(saasPaymentRequests).values({
        userId: user.id, serviceId: pkg.serviceId, packageId: pkg.id, subscriptionId: sub.id,
        senderNumber, trxId, amount: pkg.price, status: "pending",
      }).returning({ id: saasPaymentRequests.id });
      return { paymentId: payment.id };
    });
    if (!result) return NextResponse.json({ error: "প্যাকেজ বা সার্ভিস পাওয়া যায়নি।" }, { status: 404 });
    return NextResponse.json({ ok: true, paymentId: result.paymentId, message: "পেমেন্ট অনুরোধ জমা হয়েছে। Admin অনুমোদন না করা পর্যন্ত সার্ভিস চালু হবে না।" }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505")
      return NextResponse.json({ error: "এই Transaction ID আগে জমা হয়েছে।" }, { status: 409 });
    return NextResponse.json({ error: "পেমেন্ট অনুরোধ জমা দেওয়া যায়নি।" }, { status: 503 });
  }
}
