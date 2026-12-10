import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "a-story-called-us",
    phase: 1,
    supabaseConfigured: isSupabaseConfigured(),
  });
}
