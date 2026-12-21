import crypto from "node:crypto";

/**
 * Shared hashing and same-origin helpers used by guest capability routes.
 * Legacy Birthday Links token/CSRF helpers were retired.
 */

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Bind a capability to the exact guest session cookie that requested it.
 * This is a session binding, not individual identity verification.
 */
export function hashGuestSessionBinding(rawGuestSessionToken: string): string {
  return sha256Hex(`ascu:guest-session:v1:${rawGuestSessionToken}`);
}

export function getAllowedOrigins(
  requestUrl: string,
  siteUrl?: string | null,
): string[] {
  const origins = new Set<string>();

  for (const raw of [requestUrl, siteUrl]) {
    if (!raw || typeof raw !== "string") continue;
    try {
      const origin = new URL(raw).origin;
      if (origin !== "null") origins.add(origin);
    } catch {
      // Ignore malformed configuration. The request origin still applies.
    }
  }

  return [...origins];
}

/**
 * Require a same-origin Origin header, or a strict Referer fallback when
 * Origin is absent. A request with neither header is rejected.
 */
export function getAllowedOriginsForRequest(
  request: Request,
  siteUrl?: string | null,
): string[] {
  const origins = new Set(getAllowedOrigins(request.url, siteUrl));
  // Only the directly connected Host header is used. Forwarded host headers
  // are not trusted unless a trusted-proxy requirement is demonstrated.
  const host = request.headers.get("host");
  if (host) {
    try {
      const protocol = new URL(request.url).protocol;
      const origin = new URL(`${protocol}//${host}`).origin;
      if (origin !== "null") origins.add(origin);
    } catch {
      // Ignore a malformed host header. Configured origins still apply.
    }
  }
  return [...origins];
}

export function isSameOriginRequest(
  request: Request,
  allowedOrigins: string[],
): boolean {
  const allowed = new Set<string>();
  for (const raw of allowedOrigins) {
    try {
      const origin = new URL(raw).origin;
      if (origin !== "null") allowed.add(origin);
    } catch {
      // Ignore malformed entries.
    }
  }

  if (allowed.size === 0) return false;

  const originHeader = request.headers.get("origin");
  const candidate = originHeader
    ? originHeader
    : request.headers.get("referer");

  if (!candidate || candidate === "null") return false;

  try {
    const parsed = new URL(candidate);
    if (parsed.origin === "null") return false;
    return allowed.has(parsed.origin);
  } catch {
    return false;
  }
}
