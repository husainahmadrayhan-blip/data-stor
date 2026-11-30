import type { TransactionSql } from "postgres";

export const PAYMENT_RECEIVER_NUMBER = "01747697869";
export const RECORD_UNLOCK_PRICE = 30;
export const MAX_WALLET_CREDIT = 100_000;
export const MAX_WALLET_BALANCE = 2_000_000_000;

export function parseRecordId(value: string): number | null {
  if (!/^[1-9]\d{0,14}$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

export function normalizeDigits(value: string): string {
  return String(value || "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
}

export function validatePaymentSubmissionInput(body: unknown): {
  senderNumber: string;
  trxId: string;
  amount: number;
} | null {
  if (!body || typeof body !== "object") return null;
  const input = body as Record<string, unknown>;
  const senderNumber = normalizeDigits(String(input.senderNumber ?? "")).replace(/\D/g, "");
  const trxId = String(input.trxId ?? "").trim().toUpperCase();
  const amount = Number(input.amount);
  if (
    !/^01[3-9]\d{8}$/.test(senderNumber) ||
    !/^[A-Z0-9_-]{4,64}$/.test(trxId) ||
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > MAX_WALLET_CREDIT
  ) {
    return null;
  }
  return { senderNumber, trxId, amount };
}

export function validateCreditInput(body: unknown): {
  userId: number;
  amount: number;
  reason: string;
  idempotencyKey: string;
} | null {
  if (!body || typeof body !== "object") return null;
  const input = body as Record<string, unknown>;
  const userId = input.userId;
  const amount = input.amount;
  const reason = input.reason;
  const idempotencyKey = input.idempotencyKey;
  if (
    typeof userId !== "number" ||
    !Number.isSafeInteger(userId) ||
    userId < 1 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > MAX_WALLET_CREDIT ||
    typeof reason !== "string" ||
    reason.trim().length < 3 ||
    reason.trim().length > 300 ||
    typeof idempotencyKey !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)
  ) {
    return null;
  }

  return {
    userId,
    amount,
    reason: reason.trim(),
    idempotencyKey,
  };
}

export function maskBrn(brn: string): string {
  return `•••••••••••••${brn.slice(-4)}`;
}

export function presentSearchRecord(
  row: { id: number; brn: string; dob: string; bn: string; en: string; gender: string },
  unlocked: boolean,
) {
  const visible = {
    id: row.id,
    maskedBrn: maskBrn(row.brn),
    unlocked,
    price: RECORD_UNLOCK_PRICE,
    dob: row.dob,
    bn: row.bn,
    en: row.en,
    gender: row.gender,
  };
  return unlocked ? { ...visible, brn: row.brn } : visible;
}

export function isSameOriginJsonRequest(request: Request): boolean {
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const origin = request.headers.get("origin");
  return contentType === "application/json" && (!origin || origin === new URL(request.url).origin);
}

export async function takeWalletActionLimit(
  tx: TransactionSql,
  action: string,
  userId: number,
  windowSeconds: number,
  limit: number,
): Promise<boolean> {
  const [row] = await tx<{ request_count: number }[]>`
    INSERT INTO wallet_action_limits (action, user_id, window_started_at, request_count)
    VALUES (${action}, ${userId}, NOW(), 1)
    ON CONFLICT (action, user_id) DO UPDATE SET
      window_started_at = CASE
        WHEN wallet_action_limits.window_started_at <= NOW() - make_interval(secs => ${windowSeconds})
        THEN NOW() ELSE wallet_action_limits.window_started_at END,
      request_count = CASE
        WHEN wallet_action_limits.window_started_at <= NOW() - make_interval(secs => ${windowSeconds})
        THEN 1 ELSE wallet_action_limits.request_count + 1 END
    RETURNING request_count
  `;
  return !!row && row.request_count <= limit;
}
