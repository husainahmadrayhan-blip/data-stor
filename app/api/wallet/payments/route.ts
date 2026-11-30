import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db, sqlClient } from "@/lib/db";
import { paymentRequests } from "@/database/schema";
import { isSameOriginJsonRequest, PAYMENT_RECEIVER_NUMBER, validatePaymentSubmissionInput } from "@/lib/wallet";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });

  try {
    const requests = await db.select({
      id: paymentRequests.id,
      paymentNumber: paymentRequests.paymentNumber,
      senderNumber: paymentRequests.senderNumber,
      trxId: paymentRequests.trxId,
      amount: paymentRequests.amount,
      status: paymentRequests.status,
      adminNote: paymentRequests.adminNote,
      createdAt: paymentRequests.createdAt,
      reviewedAt: paymentRequests.reviewedAt,
    }).from(paymentRequests)
      .where(eq(paymentRequests.userId, user.id))
      .orderBy(desc(paymentRequests.createdAt))
      .limit(50);

    return NextResponse.json({ paymentNumber: PAYMENT_RECEIVER_NUMBER, requests }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "পেমেন্ট অনুরোধ লোড করা যায়নি।" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন।" }, { status: 401 });
  if (user.accountStatus !== "approved") {
    return NextResponse.json({ error: "শুধু অনুমোদিত ইউজার Transaction জমা দিতে পারবেন।" }, { status: 403 });
  }
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধের তথ্য সঠিক নয়।" }, { status: 400 });
  }

  const input = validatePaymentSubmissionInput(body);
  if (!input) {
    return NextResponse.json({ error: "সঠিক ১১ সংখ্যার প্রেরক নম্বর, বৈধ Transaction নম্বর ও ১–১০০০০০ টাকা দিন।" }, { status: 400 });
  }

  try {
    const [created] = await sqlClient<{ id: number; status: string; trx_id: string }[]>`
      INSERT INTO payment_requests (user_id, payment_number, sender_number, trx_id, amount, status)
      VALUES (${user.id}, ${PAYMENT_RECEIVER_NUMBER}, ${input.senderNumber}, ${input.trxId}, ${input.amount}, 'pending')
      RETURNING id, status, trx_id
    `;
    return NextResponse.json({
      ok: true,
      request: created,
      message: `Transaction ${input.trxId} জমা হয়েছে। অ্যাডমিন ভেরিফাই করলে ব্যালেন্স যোগ হবে।`,
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "এই Transaction নম্বরটি ইতিমধ্যে জমা দেওয়া হয়েছে।" }, { status: 409 });
    }
    return NextResponse.json({ error: "Transaction জমা দেওয়া যায়নি।" }, { status: 503 });
  }
}
