import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIES } from "@/lib/auth/constants";
import { checkRateLimit, getClientIp, recordFailedAttempt } from "@/lib/auth/rate-limit";
import { getGuestCredential } from "@/lib/birthday/session";
import {
  getAllowedOriginsForRequest,
  isSameOriginRequest,
} from "@/lib/birthday/security";
import { publicEnv } from "@/lib/env";
import {
  hashGuestBirthdayPathCapability,
  hashGuestBirthdayPathSession,
  consumeGuestBirthdayPathCapability,
} from "@/lib/entrance/guest-birthday-path-capability";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function POST(request: NextRequest) {
  const rateKey = `guest-birthday-path-activate:${getClientIp(request)}`;
  const rateLimit = await checkRateLimit(rateKey);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests." },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const allowedOrigins = getAllowedOriginsForRequest(request, publicEnv.siteUrl);
  if (!isSameOriginRequest(request, allowedOrigins)) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json(
      { ok: false, error: "Request origin is not allowed." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const credential = getGuestCredential(request);
  if (!credential) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const capabilityToken =
    request.cookies.get(AUTH_COOKIES.guestBirthdayPathCapability)?.value ?? "";
  if (!capabilityToken) {
    return NextResponse.json(
      { ok: false, error: "Capability is missing." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Capability storage is not configured." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const result = await consumeGuestBirthdayPathCapability(admin, {
    capabilityHash: hashGuestBirthdayPathCapability(capabilityToken),
    guestSessionHash: hashGuestBirthdayPathSession(credential.rawToken),
  });

  if (!result.ok) {
    if (result.reason === "db-error") {
      await recordFailedAttempt(rateKey);
      return NextResponse.json(
        { ok: false, error: "Could not activate the capability." },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    const expiredResponse = NextResponse.json(
      { ok: false, error: "Capability is invalid or expired." },
      { status: 410, headers: NO_STORE_HEADERS },
    );
    expiredResponse.cookies.set(AUTH_COOKIES.guestBirthdayPathCapability, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return expiredResponse;
  }

  const response = NextResponse.json(
    {
      ok: true,
      activated: true,
      alreadyConsumed: result.alreadyConsumed,
    },
    { headers: NO_STORE_HEADERS },
  );

  // Clear the cookie only after confirmed activation success.
  response.cookies.set(AUTH_COOKIES.guestBirthdayPathCapability, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}