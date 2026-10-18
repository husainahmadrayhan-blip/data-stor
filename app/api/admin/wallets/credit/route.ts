import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sqlClient } from "@/lib/db";
import { isSameOriginJsonRequest, MAX_WALLET_BALANCE, takeWalletActionLimit, validateCreditInput } from "@/lib/wallet";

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
  const input = validateCreditInput(body);
  if (!input) return NextResponse.json({ error: "ইউজার, ১–১০০০০০ টাকা, কারণ ও বৈধ request key দিন।" }, { status: 400 });

  try {
    const result = await sqlClient.begin(async (tx) => {
      const [previous] = await tx<{
        wallet_id: number;
        type: string;
        amount: number;
      }[]>`
        SELECT wallet_id, type, amount
        FROM wallet_transactions WHERE idempotency_key = ${input.idempotencyKey}
      `;
      if (previous) {
        const [wallet] = await tx<{ user_id: number; balance: number }[]>`SELECT user_id, balance FROM wallets WHERE id = ${previous.wallet_id}`;
        if (previous.type !== "CREDIT" || previous.amount !== input.amount || wallet?.user_id !== input.userId) {
          return { kind: "conflict" as const };
        }
        return { kind: "replayed" as const, balance: wallet.balance };
      }

      const [target] = await tx<{ id: number; account_status: string; role: string }[]>`
        SELECT id, account_status, role FROM app_users WHERE id = ${input.userId}
      `;
      if (!target || target.role !== "user") return { kind: "user-not-found" as const };
      if (target.account_status !== "approved") return { kind: "user-not-approved" as const };
      if (!await takeWalletActionLimit(tx, "admin-wallet-credit", admin.id, 3600, 20)) {
        return { kind: "rate-limit" as const };
      }

      await tx`INSERT INTO wallets (user_id) VALUES (${input.userId}) ON CONFLICT (user_id) DO NOTHING`;
      const [wallet] = await tx<{ id: number; balance: number }[]>`
        SELECT id, balance FROM wallets WHERE user_id = ${input.userId} FOR UPDATE
      `;
      if (!wallet) throw new Error("WALLET_NOT_FOUND");
      const balanceAfter = wallet.balance + input.amount;
      if (!Number.isSafeInteger(balanceAfter) || balanceAfter > MAX_WALLET_BALANCE) return { kind: "limit" as const };

      await tx`UPDATE wallets SET balance = ${balanceAfter}, updated_at = NOW() WHERE id = ${wallet.id}`;
      await tx`
        INSERT INTO wallet_transactions
          (wallet_id, type, amount, balance_before, balance_after, reason, idempotency_key, created_by_admin_id)
        VALUES
          (${wallet.id}, 'CREDIT', ${input.amount}, ${wallet.balance}, ${balanceAfter},
           ${input.reason}, ${input.idempotencyKey}, ${admin.id})
      `;
      return { kind: "credited" as const, balance: balanceAfter };
    });

    if (result.kind === "conflict") return NextResponse.json({ error: "এই request key আগে অন্য ক্রেডিটে ব্যবহৃত হয়েছে।" }, { status: 409 });
    if (result.kind === "user-not-found") return NextResponse.json({ error: "ইউজার পাওয়া যায়নি।" }, { status: 404 });
    if (result.kind === "user-not-approved") return NextResponse.json({ error: "শুধু অনুমোদিত ইউজারের ওয়ালেটে ক্রেডিট দেওয়া যাবে।" }, { status: 409 });
    if (result.kind === "limit") return NextResponse.json({ error: "ওয়ালেট ব্যালেন্স সীমা অতিক্রম করবে।" }, { status: 409 });
    if (result.kind === "rate-limit") return NextResponse.json({ error: "প্রতি ঘণ্টায় সর্বোচ্চ ২০টি ওয়ালেট ক্রেডিট করা যায়।" }, { status: 429, headers: { "Retry-After": "3600" } });
    return NextResponse.json({
      ok: true,
      replayed: result.kind === "replayed",
      balance: result.balance,
      message: result.kind === "replayed" ? "এই অনুরোধের ক্রেডিট আগেই সম্পন্ন হয়েছে।" : "ভার্চুয়াল ব্যালেন্স যোগ করা হয়েছে।",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "এই request key ইতিমধ্যে ব্যবহৃত হয়েছে; duplicate credit প্রয়োগ করা হয়নি।" }, { status: 409 });
    }
    return NextResponse.json({ error: "ক্রেডিট সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।" }, { status: 503 });
  }
}
