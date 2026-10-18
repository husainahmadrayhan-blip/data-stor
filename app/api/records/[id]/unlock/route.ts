import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sqlClient } from "@/lib/db";
import { isSameOriginJsonRequest, parseRecordId, RECORD_UNLOCK_PRICE, takeWalletActionLimit } from "@/lib/wallet";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "লগইন ও Admin অনুমোদন প্রয়োজন।" }, { status: 401 });
  if (!isSameOriginJsonRequest(request)) return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 403 });

  const recordId = parseRecordId((await params).id);
  if (!recordId) return NextResponse.json({ error: "রেকর্ড আইডি সঠিক নয়।" }, { status: 400 });
  try {
    const result = await sqlClient.begin(async (tx) => {
      await tx`INSERT INTO wallets (user_id) VALUES (${user.id}) ON CONFLICT (user_id) DO NOTHING`;
      const [wallet] = await tx<{ id: number; balance: number }[]>`
        SELECT id, balance FROM wallets WHERE user_id = ${user.id} FOR UPDATE
      `;
      if (!wallet) throw new Error("WALLET_NOT_FOUND");

      const [previousUnlock] = await tx<{ id: number }[]>`
        SELECT id FROM record_unlocks WHERE user_id = ${user.id} AND record_id = ${recordId}
      `;
      const [record] = await tx<{
        id: number;
        brn: string;
        dob: string;
        name_bn: string;
        name_en: string;
        gender: string;
      }[]>`
        SELECT id, brn, dob::text AS dob, name_bn, name_en, gender
        FROM birth_records WHERE id = ${recordId}
      `;
      if (!record) return { kind: "not-found" as const, balance: wallet.balance };
      if (previousUnlock) return { kind: "already-unlocked" as const, balance: wallet.balance, record };
      if (!await takeWalletActionLimit(tx, "record-unlock", user.id, 60, 30)) {
        return { kind: "rate-limit" as const, balance: wallet.balance };
      }
      if (wallet.balance < RECORD_UNLOCK_PRICE) {
        return { kind: "insufficient" as const, balance: wallet.balance, record: undefined };
      }

      const balanceAfter = wallet.balance - RECORD_UNLOCK_PRICE;
      await tx`UPDATE wallets SET balance = ${balanceAfter}, updated_at = NOW() WHERE id = ${wallet.id}`;
      const [transaction] = await tx<{ id: number }[]>`
        INSERT INTO wallet_transactions
          (wallet_id, type, amount, balance_before, balance_after, reason, reference_id)
        VALUES
          (${wallet.id}, 'DEBIT', ${RECORD_UNLOCK_PRICE}, ${wallet.balance}, ${balanceAfter},
           'Record unlock', ${String(recordId)})
        RETURNING id
      `;
      if (!transaction) throw new Error("TRANSACTION_INSERT_FAILED");
      await tx`
        INSERT INTO record_unlocks (user_id, record_id, transaction_id, price)
        VALUES (${user.id}, ${recordId}, ${transaction.id}, ${RECORD_UNLOCK_PRICE})
      `;
      return { kind: "unlocked" as const, balance: balanceAfter, record };
    });

    if (result.kind === "not-found") return NextResponse.json({ error: "রেকর্ড পাওয়া যায়নি।" }, { status: 404 });
    if (result.kind === "insufficient") {
      return NextResponse.json({ error: "ব্যালেন্স পর্যাপ্ত নয়। ওয়ালেটে ভার্চুয়াল ব্যালেন্স যোগ করতে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।", balance: result.balance }, { status: 402 });
    }
    if (result.kind === "rate-limit") return NextResponse.json({ error: "খুব দ্রুত অনুরোধ করা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" }, { status: 429, headers: { "Retry-After": "60" } });
    return NextResponse.json({
      unlocked: true,
      alreadyUnlocked: result.kind === "already-unlocked",
      balance: result.balance,
      record: {
        id: result.record.id,
        brn: result.record.brn,
        dob: result.record.dob,
        bn: result.record.name_bn,
        en: result.record.name_en,
        gender: result.record.gender,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Record unlock transaction failed.");
    return NextResponse.json({ error: "রেকর্ড আনলক করা যায়নি। পরে আবার চেষ্টা করুন।" }, { status: 503 });
  }
}
