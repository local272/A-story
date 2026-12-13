import { RATE_LIMIT_POLICY } from "@/lib/auth/constants";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

interface RateLimitBucket {
  failures: number;
  resetAtMs: number;
}

// Dev-only fallback when SUPABASE_SERVICE_ROLE_KEY is not configured locally.
const globalForDevRateLimit = globalThis as unknown as {
  __ascuDevRateLimitStore?: Map<string, RateLimitBucket>;
};

function getDevStore(): Map<string, RateLimitBucket> {
  if (!globalForDevRateLimit.__ascuDevRateLimitStore) {
    globalForDevRateLimit.__ascuDevRateLimitStore = new Map();
  }
  return globalForDevRateLimit.__ascuDevRateLimitStore;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

interface RateLimitOptions {
  /**
   * Local development only. Never relaxes production limits.
   * Owner sign-in uses this so local testing is not blocked.
   */
  allowLocalDevelopment?: boolean;
}

export async function checkRateLimit(
  key: string,
  options: RateLimitOptions = {},
): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  if (options.allowLocalDevelopment && process.env.NODE_ENV === "development") {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const admin = createSupabaseAdminClient();

  if (!admin) {
    if (process.env.NODE_ENV === "production") {
      return { allowed: false, retryAfterSeconds: 60 };
    }

    const store = getDevStore();
    const now = Date.now();
    const bucket = store.get(key);
    if (!bucket || now >= bucket.resetAtMs) {
      if (bucket) store.delete(key);
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (bucket.failures >= RATE_LIMIT_POLICY.entranceAttemptsPerWindow) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.resetAtMs - now) / 1000),
        ),
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const { data, error } = await admin
    .from("auth_rate_limits")
    .select("failures, reset_at")
    .eq("rate_key", key)
    .maybeSingle();

  if (error) {
    return { allowed: false, retryAfterSeconds: 60 };
  }

  if (!data) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  const resetAtMs = Date.parse(data.reset_at);

  if (Number.isNaN(resetAtMs) || now >= resetAtMs) {
    await admin.from("auth_rate_limits").delete().eq("rate_key", key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (data.failures >= RATE_LIMIT_POLICY.entranceAttemptsPerWindow) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export async function recordFailedAttempt(key: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  const now = Date.now();
  const windowMs = RATE_LIMIT_POLICY.windowSeconds * 1000;

  if (!admin) {
    if (process.env.NODE_ENV === "production") {
      return;
    }

    const store = getDevStore();
    const existing = store.get(key);
    if (!existing || now >= existing.resetAtMs) {
      if (store.size > 2000) store.clear();
      store.set(key, { failures: 1, resetAtMs: now + windowMs });
      return;
    }
    existing.failures += 1;
    return;
  }

  const { data } = await admin
    .from("auth_rate_limits")
    .select("failures, reset_at")
    .eq("rate_key", key)
    .maybeSingle();

  const existingResetMs = data ? Date.parse(data.reset_at) : 0;
  const isActiveWindow =
    Boolean(data) && !Number.isNaN(existingResetMs) && now < existingResetMs;

  const nextFailures = isActiveWindow && data ? data.failures + 1 : 1;
  const nextResetAt = isActiveWindow && data
    ? data.reset_at
    : new Date(now + windowMs).toISOString();

  await admin.from("auth_rate_limits").upsert(
    {
      rate_key: key,
      failures: nextFailures,
      reset_at: nextResetAt,
      updated_at: new Date(now).toISOString(),
    },
    { onConflict: "rate_key" },
  );
}

export async function clearRateLimit(key: string): Promise<void> {
  const admin = createSupabaseAdminClient();

  if (!admin) {
    if (process.env.NODE_ENV !== "production") {
      getDevStore().delete(key);
    }
    return;
  }

  await admin.from("auth_rate_limits").delete().eq("rate_key", key);
}
