import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sqlClient } from "@/lib/db";
import { parseRecordId, takeWalletActionLimit } from "@/lib/wallet";
export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
export async function POST(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unified Platform session à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤" }, { status: 401 });
  const recordId = parseRecordId((await params).id);
  if (!recordId) return NextResponse.json({ error: "à¦°à§‡à¦•à¦°à§à¦¡ à¦†à¦‡à¦¡à¦¿ à¦¸à¦ à¦¿à¦• à¦¨à§Ÿà¥¤" }, { status: 400 });
  const pricePaisa = Number(request.headers.get("x-platform-service-price-paisa") || 0);
  const holdId = String(request.headers.get("x-platform-hold-id") || "");
  if (!Number.isSafeInteger(pricePaisa) || pricePaisa <= 0 || !holdId || holdId.length > 100)
    return NextResponse.json({ error: "Central Wallet Hold à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤" }, { status: 503 });
  const priceBdt = Math.max(1, Math.ceil(pricePaisa / 100));
  try {
    const result = await sqlClient.begin(async (tx) => {
      // Fetch record and unlock status together using the existing unique index.
      const [state] = await tx`
        SELECT r.id, r.brn, r.dob::text AS dob, r.name_bn, r.name_en, r.gender,
               u.id AS unlock_id, u.platform_transaction_id
        FROM birth_records r
        LEFT JOIN record_unlocks u ON u.record_id = r.id AND u.user_id = ${user.id}
        WHERE r.id = ${recordId}
        LIMIT 1
      `;
      if (!state) return { kind: "not-found" as const };
      const record = { id: state.id, brn: state.brn, dob: state.dob, name_bn: state.name_bn, name_en: state.name_en, gender: state.gender };
      if (state.unlock_id) return { kind: "already-unlocked" as const, record, platformTransactionId: state.platform_transaction_id };
      if (!await takeWalletActionLimit(tx, "record-unlock", user.id, 60, 30)) return { kind: "rate-limit" as const };
      // Keep wallet creation, audit transaction, and unlock insert atomic in one DB round-trip.
      const [unlockWrite] = await tx`
        WITH wallet_row AS (
          INSERT INTO wallets (user_id) VALUES (${user.id})
          ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
          RETURNING id
        ), audit AS (
          INSERT INTO wallet_transactions
            (wallet_id, type, amount, balance_before, balance_after, reason, reference_id, idempotency_key)
          SELECT wallet_row.id, 'DEBIT', ${priceBdt}, 0, 0, 'Unified Platform Central Wallet settled',
            ${String(recordId)}, ${"platform-unlock:" + holdId}
          FROM wallet_row
          ON CONFLICT (idempotency_key) DO UPDATE SET idempotency_key = EXCLUDED.idempotency_key
          RETURNING id
        )
        INSERT INTO record_unlocks (user_id, record_id, transaction_id, platform_transaction_id, price)
        SELECT ${user.id}, ${recordId}, audit.id, ${holdId}, ${priceBdt} FROM audit
        RETURNING id
      `;
      if (!unlockWrite) throw new Error("UNLOCK_WRITE_FAILED");
      return { kind: "unlocked" as const, record };
    });
    if (result.kind === "not-found") return NextResponse.json({ error: "à¦°à§‡à¦•à¦°à§à¦¡ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤" }, { status: 404 });
    if (result.kind === "rate-limit") return NextResponse.json({ error: "à¦–à§à¦¬ à¦¦à§à¦°à§à¦¤ à¦…à¦¨à§à¦°à§‹à¦§ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤ à¦à¦• à¦®à¦¿à¦¨à¦¿à¦Ÿ à¦ªà¦°à§‡ à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤" }, { status: 429, headers: { "Retry-After": "60" } });
    return NextResponse.json({ unlocked: true, alreadyUnlocked: result.kind === "already-unlocked", billing: "central",
      platformTransactionId: result.kind === "already-unlocked" ? result.platformTransactionId : null,
      record: { id: result.record.id, brn: result.record.brn, dob: result.record.dob, bn: result.record.name_bn, en: result.record.name_en, gender: result.record.gender }
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Central Wallet record unlock transaction failed.");
    return NextResponse.json({ error: "à¦°à§‡à¦•à¦°à§à¦¡ à¦†à¦¨à¦²à¦• à¦•à¦°à¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤ à¦ªà¦°à§‡ à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤" }, { status: 503 });
  }
}
