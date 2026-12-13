import { NextResponse } from "next/server";
import { APP_ROUTES } from "@/lib/auth/constants";
import { isAuthorizedOwnerUser } from "@/lib/auth/guards";
import {
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/auth/rate-limit";
import { getServerEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateKey = `owner:${clientIp}`;
  const rateStatus = await checkRateLimit(rateKey, {
    allowLocalDevelopment: true,
  });

  if (!rateStatus.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many sign-in attempts. Please wait a few minutes.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateStatus.retryAfterSeconds),
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400 },
    );
  }

  const email =
    typeof body === "object" &&
    body !== null &&
    "email" in body &&
    typeof (body as { email?: unknown }).email === "string"
      ? (body as { email: string }).email.trim()
      : "";

  const password =
    typeof body === "object" &&
    body !== null &&
    "password" in body &&
    typeof (body as { password?: unknown }).password === "string"
      ? (body as { password: string }).password
      : "";

  if (!email || !password || !email.includes("@")) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email and password." },
      { status: 400 },
    );
  }

  const { ownerEmail, ownerUserId } = getServerEnv();
  if (!ownerEmail.trim() && !ownerUserId.trim()) {
    return NextResponse.json(
      {
        ok: false,
        error: "Owner authentication is not configured yet.",
      },
      { status: 503 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        error: "Owner authentication is not configured yet.",
      },
      { status: 503 },
    );
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json(
      { ok: false, error: "Invalid credentials." },
      { status: 401 },
    );
  }

  if (!isAuthorizedOwnerUser(data.user)) {
    await supabase.auth.signOut();
    await recordFailedAttempt(rateKey);
    return NextResponse.json(
      { ok: false, error: "Invalid credentials." },
      { status: 401 },
    );
  }

  await clearRateLimit(rateKey);

  return NextResponse.json({
    ok: true,
    redirectTo: APP_ROUTES.ownerDashboard,
  });
}
