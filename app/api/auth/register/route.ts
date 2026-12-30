import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function POST() { return NextResponse.json({ error: "Unified Platform থেকে অ্যাকাউন্ট তৈরি করুন।" }, { status: 410 }); }
