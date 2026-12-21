import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hashGuestSessionBinding } from "../birthday/security.ts";

export const GUEST_BIRTHDAY_PATH_CAPABILITY_COOKIE =
  "ascu_guest_birthday_path_cap";

export const GUEST_BIRTHDAY_PATH_CAPABILITY_TTL_SECONDS = 5 * 60;

export type GuestBirthdayPathCapabilityResult =
  | { ok: true; id: string; expiresAt: string }
  | { ok: false; reason: "db-error" };

export type ConsumeGuestBirthdayPathCapabilityResult =
  | {
      ok: true;
      id: string;
      expiresAt: string;
      alreadyConsumed: boolean;
    }
  | { ok: false; reason: "unavailable" | "db-error" };

export type GuestBirthdayPathCapabilityStatusResult =
  | {
      ok: true;
      id: string;
      expiresAt: string;
      consumed: boolean;
    }
  | { ok: false; reason: "unavailable" | "db-error" };

function asString(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function generateGuestBirthdayPathCapability(): {
  token: string;
  tokenHash: string;
} {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: sha256Hex(token) };
}

export function hashGuestBirthdayPathCapability(token: string): string {
  return sha256Hex(token);
}

export function isWellFormedGuestBirthdayPathCapabilityToken(
  value: unknown,
): value is string {
  return (
    typeof value === "string" &&
    value.length >= 32 &&
    value.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(value)
  );
}

export function hashGuestBirthdayPathSession(rawGuestSessionToken: string): string {
  return hashGuestSessionBinding(rawGuestSessionToken);
}

export async function createGuestBirthdayPathCapability(
  admin: SupabaseClient,
  input: {
    capabilityHash: string;
    guestSessionHash: string;
    expiresAt: Date;
  },
): Promise<GuestBirthdayPathCapabilityResult> {
  const { data, error } = await admin
    .from("guest_birthday_path_capabilities")
    .insert({
      capability_hash: input.capabilityHash,
      guest_session_hash: input.guestSessionHash,
      expires_at: input.expiresAt.toISOString(),
    })
    .select("id, expires_at")
    .single();

  if (error || !data) {
    return { ok: false, reason: "db-error" };
  }

  const id = asString((data as { id?: unknown }).id);
  const expiresAt = asString((data as { expires_at?: unknown }).expires_at);
  if (!id || !expiresAt) {
    return { ok: false, reason: "db-error" };
  }

  return { ok: true, id, expiresAt };
}

export async function getGuestBirthdayPathCapabilityStatus(
  admin: SupabaseClient,
  input: {
    capabilityHash: string;
    guestSessionHash: string;
    now?: Date;
  },
): Promise<GuestBirthdayPathCapabilityStatusResult> {
  const { data, error } = await admin
    .from("guest_birthday_path_capabilities")
    .select("id, expires_at, consumed_at, guest_session_hash")
    .eq("capability_hash", input.capabilityHash)
    .maybeSingle();

  if (error) {
    return { ok: false, reason: "db-error" };
  }
  if (!data) {
    return { ok: false, reason: "unavailable" };
  }

  const row = data as {
    id?: unknown;
    expires_at?: unknown;
    consumed_at?: unknown;
    guest_session_hash?: unknown;
  };

  const id = asString(row.id);
  const expiresAt = asString(row.expires_at);
  const guestSessionHash = asString(row.guest_session_hash);
  const consumedAt = row.consumed_at ? String(row.consumed_at) : null;
  const nowMs = (input.now ?? new Date()).getTime();

  if (!id || !expiresAt || guestSessionHash !== input.guestSessionHash) {
    return { ok: false, reason: "unavailable" };
  }

  const expiresMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
    return { ok: false, reason: "unavailable" };
  }

  return {
    ok: true,
    id,
    expiresAt,
    consumed: consumedAt !== null,
  };
}

export async function consumeGuestBirthdayPathCapability(
  admin: SupabaseClient,
  input: {
    capabilityHash: string;
    guestSessionHash: string;
    now?: Date;
  },
): Promise<ConsumeGuestBirthdayPathCapabilityResult> {
  const now = input.now ?? new Date();
  const { data, error } = await admin.rpc(
    "consume_guest_birthday_path_capability",
    {
      p_capability_hash: input.capabilityHash,
      p_guest_session_hash: input.guestSessionHash,
      p_now: now.toISOString(),
    },
  );

  if (error) {
    return { ok: false, reason: "db-error" };
  }

  const rows = Array.isArray(data) ? data : data ? [data] : [];
  const row = rows[0] as
    | {
        id?: unknown;
        expires_at?: unknown;
        already_consumed?: unknown;
      }
    | undefined;

  if (!row) {
    return { ok: false, reason: "unavailable" };
  }

  const id = asString(row.id);
  const expiresAt = asString(row.expires_at);
  if (!id || !expiresAt) {
    return { ok: false, reason: "db-error" };
  }

  return {
    ok: true,
    id,
    expiresAt,
    alreadyConsumed: row.already_consumed === true,
  };
}

export async function cleanupExpiredGuestBirthdayPathCapabilities(
  admin: SupabaseClient,
  now: Date = new Date(),
): Promise<void> {
  await admin
    .from("guest_birthday_path_capabilities")
    .delete()
    .lt("expires_at", new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());
}