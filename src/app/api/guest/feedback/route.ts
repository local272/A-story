import { NextResponse } from "next/server";
import { getGuestSession, getVerifiedOwnerUser } from "@/lib/auth/guards";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { getAllowedOriginsForRequest, isSameOriginRequest } from "@/lib/birthday/security";
import { publicEnv } from "@/lib/env";
import { saveGuestFeedback, validateFeedbackSubmission } from "@/lib/story/feedback";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const allowedOrigins = getAllowedOriginsForRequest(request, publicEnv.siteUrl);
  if (!isSameOriginRequest(request, allowedOrigins)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  const [guest, owner] = await Promise.all([getGuestSession(), getVerifiedOwnerUser()]);
  if (!guest && !owner) {
    return NextResponse.json({ ok: false, error: "Please unlock the story first." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(`guest-feedback:${ip}`, { allowLocalDevelopment: true });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many notes sent right now. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  const body = await request.json().catch(() => null);
  const validated = validateFeedbackSubmission(body);
  if (!validated.ok) {
    return NextResponse.json({ ok: false, error: validated.error }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  }

  const result = await saveGuestFeedback(admin, validated.data);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: result.record.id });
}
