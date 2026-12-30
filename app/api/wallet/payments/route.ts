import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function GET() { return NextResponse.json({ central: true, requests: [] }, { headers: { "Cache-Control": "no-store" } }); }
export async function POST() { return NextResponse.json({ error: "Data Store-এর আলাদা Wallet Top-up বন্ধ। Unified Platform Central Wallet ব্যবহার করুন।" }, { status: 410 }); }
