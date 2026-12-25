import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sqlClient } from "@/lib/db";
import { isSameOriginJsonRequest } from "@/lib/wallet";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "সঠিক তথ্য দিন।" }, { status: 400 }); }
  const x = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const paymentId = Number(x.paymentId);
  const decision = x.decision === "approve" ? "verified" : x.decision === "reject" ? "rejected" : "";
  const note = typeof x.adminNote === "string" ? x.adminNote.trim().slice(0, 300) : "";
  if (!Number.isSafeInteger(paymentId) || paymentId < 1 || !decision) return NextResponse.json({ error: "Payment ID ও approve/reject দিন।" }, { status: 400 });
  try {
    const result = await sqlClient.begin(async (tx) => {
      const [p] = await tx<{id:number; subscription_id:number; status:string; amount:number; package_price:number; duration_days:number; quota_limit:number}[]>\`
        SELECT p.id,p.subscription_id,p.status,p.amount,sp.price AS package_price,sp.duration_days,sp.quota_limit
        FROM saas_payment_requests p JOIN saas_packages sp ON sp.id=p.package_id
        WHERE p.id=${paymentId} FOR UPDATE OF p
      \`;
      if (!p) return "missing";
      if (p.status !== "pending") return "reviewed";
      if (decision === "rejected") {
        await tx\`UPDATE saas_payment_requests SET status='rejected',admin_note=${note || "Admin rejected"},reviewed_by_admin_id=${admin.id},reviewed_at=NOW() WHERE id=${paymentId}\`;
        await tx\`UPDATE saas_subscriptions SET status='rejected' WHERE id=${p.subscription_id} AND status='pending'\`;
        return "rejected";
      }
      if (p.amount !== p.package_price) return "amount";
      await tx\`UPDATE saas_subscriptions SET status='active',starts_at=NOW(),expires_at=NOW() + (${p.duration_days} || ' days')::interval,quota_limit=${p.quota_limit},approved_by_admin_id=${admin.id} WHERE id=${p.subscription_id} AND status='pending'\`;
      const [sub] = await tx<{id:number}[]>\`SELECT id FROM saas_subscriptions WHERE id=${p.subscription_id} AND status='active'\`;
      if (!sub) return "sub";
      await tx\`UPDATE saas_payment_requests SET status='verified',admin_note=${note || "Manual payment verified"},reviewed_by_admin_id=${admin.id},reviewed_at=NOW() WHERE id=${paymentId}\`;
      return "verified";
    });
    if (result === "missing") return NextResponse.json({ error: "পেমেন্ট পাওয়া যায়নি।" }, { status: 404 });
    if (result === "reviewed") return NextResponse.json({ error: "পেমেন্টটি আগেই পর্যালোচনা হয়েছে।" }, { status: 409 });
    if (result === "amount") return NextResponse.json({ error: "প্যাকেজের মূল্যের সঙ্গে অর্থের অমিল।" }, { status: 409 });
    if (result === "sub") return NextResponse.json({ error: "Subscription pending অবস্থায় নেই।" }, { status: 409 });
    return NextResponse.json({ ok: true, message: result === "verified" ? "পেমেন্ট অনুমোদিত; Subscription চালু হয়েছে।" : "পেমেন্ট প্রত্যাখ্যান করা হয়েছে।" });
  } catch { return NextResponse.json({ error: "পেমেন্ট পর্যালোচনা করা যায়নি।" }, { status: 503 }); }
}
