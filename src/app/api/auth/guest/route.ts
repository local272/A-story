import { NextResponse } from "next/server";
import { APP_ROUTES, AUTH_COOKIES } from "@/lib/auth/constants";
import { verifyGuestPassword } from "@/lib/auth/password";
import {
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/auth/rate-limit";
import {
  createSignedGuestToken,
  getGuestCookieOptions,
} from "@/lib/auth/session";
import { getServerEnv } from "@/lib/env";

const PASSCODE_REGEX = /^\d{6}$/;

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateKey = `guest:${clientIp}`;
  const rateStatus = await checkRateLimit(rateKey);

  if (!rateStatus.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many tries for now. Please wait a little while and try again.",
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
      { ok: false, error: "Something went wrong. Please try again." },
      { status: 400 },
    );
  }

  const passcode =
    typeof body === "object" &&
    body !== null &&
    "passcode" in body &&
    typeof (body as { passcode?: unknown }).passcode === "string"
      ? (body as { passcode: string }).passcode.trim()
      : "";

  if (!PASSCODE_REGEX.test(passcode)) {
    return NextResponse.json(
      { ok: false, error: "Please enter all 6 digits." },
      { status: 400 },
    );
  }

  const { guestAccessPasswordHash, sessionSigningSecret } = getServerEnv();
  if (!guestAccessPasswordHash || !sessionSigningSecret) {
    return NextResponse.json(
      {
        ok: false,
        error: "The gate isn't ready yet. Please try again later.",
      },
      { status: 503 },
    );
  }

  const isValid = verifyGuestPassword(passcode);
  if (!isValid) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json(
      {
        ok: false,
        error: "That didn't quite open the gate. Please try again.",
      },
      { status: 401 },
    );
  }

  const token = createSignedGuestToken();
  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        error: "We couldn't open the garden right now. Please try again later.",
      },
      { status: 503 },
    );
  }

  await clearRateLimit(rateKey);

  const response = NextResponse.json({
    ok: true,
    redirectTo: APP_ROUTES.garden,
  });

  response.cookies.set(AUTH_COOKIES.guestSession, token, getGuestCookieOptions());
  return response;
}
