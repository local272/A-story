import { NextResponse } from "next/server";
import { requireOwnerApiUser, type VerifiedOwner } from "@/lib/auth/guards";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import {
  getAllowedOriginsForRequest,
  isSameOriginRequest,
} from "@/lib/birthday/security";
import { publicEnv } from "@/lib/env";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

const BURST_WINDOW_MS = 60_000;
const BURST_MAX_REQUESTS = 60;

const globalForOwnerBurst = globalThis as unknown as {
  __ascuOwnerMutationBurst?: Map<string, { count: number; resetAtMs: number }>;
};

function checkOwnerMutationBurst(ownerId: string, scope: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  if (!globalForOwnerBurst.__ascuOwnerMutationBurst) {
    globalForOwnerBurst.__ascuOwnerMutationBurst = new Map();
  }
  const store = globalForOwnerBurst.__ascuOwnerMutationBurst;
  const key = `${ownerId}:${scope}`;
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now >= entry.resetAtMs) {
    store.set(key, { count: 1, resetAtMs: now + BURST_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= BURST_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAtMs - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export type OwnerMutationGuardResult =
  | { ok: true; owner: VerifiedOwner }
  | { ok: false; response: NextResponse };

/**
 * Mandatory server-side guard for all mutating `/api/owner/*` routes:
 * 1. Enforces same-origin CSRF validation (Origin / strict Referer).
 * 2. Enforces fail-closed owner authentication & authorization.
 * 3. Enforces rate limiting for sensitive mutations.
 */
export async function requireOwnerMutationGuard(
  request: Request,
  options: { scope?: string } = {},
): Promise<OwnerMutationGuardResult> {
  const allowedOrigins = getAllowedOriginsForRequest(request, publicEnv.siteUrl);
  if (!isSameOriginRequest(request, allowedOrigins)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Request origin is not allowed." },
        { status: 403, headers: NO_STORE_HEADERS },
      ),
    };
  }

  const owner = await requireOwnerApiUser();
  if (!owner) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Unauthorized." },
        { status: 401, headers: NO_STORE_HEADERS },
      ),
    };
  }

  const scope = options.scope ?? "mutation";
  const rateStatus = await checkRateLimit(`owner:${owner.id}:${scope}`, {
    allowLocalDevelopment: true,
  });
  if (!rateStatus.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Too many requests. Please wait a moment." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rateStatus.retryAfterSeconds),
          },
        },
      ),
    };
  }

  const burst = checkOwnerMutationBurst(owner.id, scope);
  if (!burst.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Too many requests. Please wait a moment." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(burst.retryAfterSeconds),
          },
        },
      ),
    };
  }

  return { ok: true, owner };
}
