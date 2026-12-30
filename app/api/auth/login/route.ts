import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function POST() {
  return NextResponse.json({ error: "Unified Platform Login ব্যবহার করুন।" }, { status: 410 });
}
