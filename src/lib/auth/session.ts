import crypto from "node:crypto";
import { GUEST_SESSION_TTL_SECONDS } from "@/lib/auth/constants";
import type { AuthSession } from "@/lib/auth/types";
import { getServerEnv } from "@/lib/env";

interface TokenPayload {
  role: "guest";
  iat: number;
  exp: number;
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createSignedGuestToken(
  ttlSeconds: number = GUEST_SESSION_TTL_SECONDS,
): string | null {
  const { sessionSigningSecret } = getServerEnv();
  if (!sessionSigningSecret || sessionSigningSecret.length < 16) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    role: "guest",
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(encoded, sessionSigningSecret);
  return `${encoded}.${signature}`;
}

export function verifySignedGuestToken(token: string): AuthSession | null {
  const { sessionSigningSecret } = getServerEnv();
  if (!sessionSigningSecret || !token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    return null;
  }

  const expectedSig = signPayload(encoded, sessionSigningSecret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<TokenPayload>;

    if (
      parsed.role !== "guest" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec >= parsed.exp) {
      return null;
    }

    return {
      role: "guest",
      authenticatedAt: new Date(parsed.iat * 1000).toISOString(),
      expiresAt: new Date(parsed.exp * 1000).toISOString(),
    };
  } catch {
    return null;
  }
}

export function getGuestCookieOptions(
  maxAgeSeconds: number = GUEST_SESSION_TTL_SECONDS,
) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
