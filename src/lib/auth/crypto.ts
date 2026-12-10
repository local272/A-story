import crypto from "node:crypto";

const SCRYPT_PREFIX = "scrypt";

/**
 * Verifies a plaintext passcode against a stored scrypt hash formatted as:
 * `scrypt$<saltHex>$<derivedKeyHex>`
 */
export function verifyScryptPassword(
  passcode: string,
  storedHash: string,
): boolean {
  if (!passcode || !storedHash) {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length % 2 !== 0) {
    return false;
  }

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const actualBuf = crypto.scryptSync(passcode, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function signHmacToken(payload: string, secret: string): string {
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyHmacToken(token: string, secret: string): string | null {
  if (!token || !secret) {
    return null;
  }

  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) {
    return null;
  }

  const payload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!payload || !providedSig) {
    return null;
  }

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  try {
    const providedBuf = Buffer.from(providedSig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (providedBuf.length !== expectedBuf.length) {
      return null;
    }
    return crypto.timingSafeEqual(providedBuf, expectedBuf) ? payload : null;
  } catch {
    return null;
  }
}
