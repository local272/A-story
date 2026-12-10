import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";

function parseGuestHash(
  rawHash: string,
): { saltHex: string; expectedHex: string } | null {
  const trimmed = rawHash.trim();
  if (!trimmed) return null;

  // Format 1: scrypt$<saltHex>$<hashHex>
  if (trimmed.startsWith("scrypt$")) {
    const parts = trimmed.split("$");
    if (parts.length !== 3 || !parts[1] || !parts[2]) {
      return null;
    }
    return { saltHex: parts[1], expectedHex: parts[2] };
  }

  // Format 2: <saltHex>:<hashHex>
  const colonParts = trimmed.split(":");
  if (colonParts.length === 2 && colonParts[0] && colonParts[1]) {
    return { saltHex: colonParts[0], expectedHex: colonParts[1] };
  }

  return null;
}

/**
 * Verifies a guest passcode against GUEST_ACCESS_PASSWORD_HASH.
 * Supports both `salt:hash` and `scrypt$salt$hash` formats.
 */
export function verifyGuestPassword(passcode: string): boolean {
  const { guestAccessPasswordHash } = getServerEnv();
  if (!guestAccessPasswordHash || !passcode) {
    return false;
  }

  const parsed = parseGuestHash(guestAccessPasswordHash);
  if (!parsed) {
    return false;
  }

  const { saltHex, expectedHex } = parsed;

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (expectedBuf.length === 0) {
      return false;
    }

    const derivedBuf = crypto.scryptSync(passcode, saltHex, expectedBuf.length);
    if (derivedBuf.length !== expectedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}
