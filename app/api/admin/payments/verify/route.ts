import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sqlClient } from "@/lib/db";
import { isSameOriginJsonRequest, MAX_WALLET_BALANCE } from "@/lib/wallet";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (admin.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধের তথ্য সঠিক নয়।" }, { status: 400 });
  }

  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const paymentId = Number(input.paymentId);
  const decision = input.decision === "verify" ? "verified" : input.decision === "reject" ? "rejected" : "";
  const adminNote = String(input.adminNote ?? "").trim().slice(0, 300);

  if (!Number.isSafeInteger(paymentId) || paymentId < 1 || !decision) {
    return NextResponse.json({ error: "সঠিক Payment ID ও সিদ্ধান্ত (verify/reject) দিন।" }, { status: 400 });
  }

  try {
    const outcome = await sqlClient.begin(async (tx) => {
      const [row] = await tx<{
        id: number;
        user_id: number;
        payment_number: string;
        sender_number: string;
        trx_id: string;
        amount: number;
        status: string;
      }[]>`
        SELECT id, user_id, payment_number, sender_number, trx_id, amount, status
        FROM payment_requests WHERE id = ${paymentId} FOR UPDATE
      `;
      if (!row) return { kind: "not-found" as const };
      if (row.status !== "pending") return { kind: "already-reviewed" as const, status: row.status };

      if (decision === "rejected") {
        await tx`
          UPDATE payment_requests
          SET status = 'rejected',
              admin_note = ${adminNote || "অ্যাডমিন কর্তৃক প্রত্যাখ্যাত"},
              reviewed_by_admin_id = ${admin.id},
              reviewed_at = NOW()
          WHERE id = ${row.id}
        `;
        return { kind: "rejected" as const, trxId: row.trx_id };
      }

      await tx`INSERT INTO wallets (user_id) VALUES (${row.user_id}) ON CONFLICT (user_id) DO NOTHING`;
      const [wallet] = await tx<{ id: number; balance: number }[]>`
        SELECT id, balance FROM wallets WHERE user_id = ${row.user_id} FOR UPDATE
      `;
      if (!wallet) throw new Error("WALLET_NOT_FOUND");
      const balanceAfter = wallet.balance + row.amount;
      if (!Number.isSafeInteger(balanceAfter) || balanceAfter > MAX_WALLET_BALANCE) {
        return { kind: "balance-limit" as const };
      }

      const idempotencyKey = crypto.randomUUID();
      await tx`UPDATE wallets SET balance = ${balanceAfter}, updated_at = NOW() WHERE id = ${wallet.id}`;
      await tx`
        INSERT INTO wallet_transactions
          (wallet_id, type, amount, balance_before, balance_after, reason, reference_id, idempotency_key, created_by_admin_id)
        VALUES
          (${wallet.id}, 'CREDIT', ${row.amount}, ${wallet.balance}, ${balanceAfter},
           ${adminNote || `TrxID ${row.trx_id} (${row.sender_number} → ${row.payment_number})`},
           ${row.trx_id}, ${idempotencyKey}, ${admin.id})
      `;
      await tx`
        UPDATE payment_requests
        SET status = 'verified',
            admin_note = ${adminNote || "ভেরিফাইড ও ব্যালেন্স যুক্ত হয়েছে"},
            reviewed_by_admin_id = ${admin.id},
            reviewed_at = NOW()
        WHERE id = ${row.id}
      `;
      return { kind: "verified" as const, trxId: row.trx_id, balance: balanceAfter };
    });

    if (outcome.kind === "not-found") return NextResponse.json({ error: "পেমেন্ট অনুরোধ পাওয়া যায়নি।" }, { status: 404 });
    if (outcome.kind === "already-reviewed") return NextResponse.json({ error: `এই Transaction আগেই ${outcome.status} হয়েছে।` }, { status: 409 });
    if (outcome.kind === "balance-limit") return NextResponse.json({ error: "ওয়ালেট ব্যালেন্স সীমা অতিক্রম করবে।" }, { status: 409 });
    if (outcome.kind === "rejected") return NextResponse.json({ ok: true, message: `Transaction ${outcome.trxId} বাতিল/প্রত্যাখ্যান করা হয়েছে।` });
    return NextResponse.json({
      ok: true,
      balance: outcome.balance,
      message: `Transaction ${outcome.trxId} ভেরিফাই হয়েছে এবং ৳${outcome.balance} ব্যালেন্স আপডেট হয়েছে।`,
    });
  } catch {
    return NextResponse.json({ error: "পেমেন্ট যাচাই সম্পন্ন করা যায়নি।" }, { status: 503 });
  }
}
