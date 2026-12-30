import { headers } from "next/headers";

export async function getCentralDataStorePriceBdt(): Promise<number> {
  // The trusted Unified Gateway injects the authoritative service price.
  // Vercel serverless functions must never call the PC's 127.0.0.1 address.
  const requestHeaders = await headers();
  const pricePaisa = Number(requestHeaders.get("x-platform-service-price-paisa") || 0);
  return Number.isSafeInteger(pricePaisa) && pricePaisa > 0
    ? Math.ceil(pricePaisa / 100) : 0;
}
