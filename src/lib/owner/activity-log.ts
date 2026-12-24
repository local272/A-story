import type { SupabaseClient } from "@supabase/supabase-js";

export type OwnerActivityAction =
  | "create"
  | "update"
  | "delete"
  | "reorder"
  | "save_draft"
  | "publish"
  | "restore"
  | "media_delete"
  | "settings_update";

export type OwnerActivityArea =
  | "timeline"
  | "memories"
  | "reasons"
  | "quiz"
  | "chapter"
  | "media"
  | "settings";

export interface OwnerActivityLogInput {
  ownerId: string;
  ownerEmail?: string | null;
  action: OwnerActivityAction;
  area: OwnerActivityArea;
  entityType: string;
  entityId?: string | null;
  summary: string;
}

export interface PersistedActivityRow {
  id: string;
  ownerId: string;
  ownerEmail: string | null;
  action: string;
  area: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
}

const SECRET_LIKE_PATTERN =
  /(bearer\s+\S+|eyJ[A-Za-z0-9_-]{10,}|sk_[A-Za-z0-9]{10,}|sb_secret_[A-Za-z0-9_-]{8,}|password\s*[:=]\s*\S+|secret\s*[:=]\s*\S+|token\s*[:=]\s*\S+)/gi;

/**
 * Strip control characters, collapse whitespace, redact secret-like tokens,
 * and clamp length so audit descriptions never leak sensitive payloads.
 */
export function sanitizeActivitySummary(input: string, maxLength = 240): string {
  const cleaned = input
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(SECRET_LIKE_PATTERN, "[redacted]")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1)}…`;
}

export function isMissingActivityTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("owner_activity_log") && (msg.includes("does not exist") || msg.includes("schema cache"));
}

/**
 * Best-effort append-only activity log writer.
 * Call ONLY after the primary mutation has succeeded.
 * Never throws and never blocks core CMS writes if the migration isn't applied yet.
 */
export async function recordOwnerActivity(
  admin: SupabaseClient,
  entry: OwnerActivityLogInput,
): Promise<{ logged: boolean; migrationPending?: boolean }> {
  try {
    const summary = sanitizeActivitySummary(entry.summary);
    const { error } = await admin.from("owner_activity_log").insert({
      owner_id: entry.ownerId,
      owner_email: entry.ownerEmail ? sanitizeActivitySummary(entry.ownerEmail, 120) : null,
      action: entry.action,
      area: entry.area,
      entity_type: sanitizeActivitySummary(entry.entityType, 60),
      entity_id: entry.entityId ? sanitizeActivitySummary(entry.entityId, 120) : null,
      summary,
    });

    if (error) {
      if (isMissingActivityTableError(error)) {
        return { logged: false, migrationPending: true };
      }
      console.error("Failed to record owner activity:", error.message);
      return { logged: false };
    }

    return { logged: true };
  } catch {
    return { logged: false };
  }
}

/**
 * Record a failed Owner operation using existing append-only schema constraints.
 * Sanitizes and prefixes summary with `[FAILED]` so failures can be filtered
 * without exposing secrets, tokens, or credentials.
 */
export async function recordOwnerFailure(
  admin: SupabaseClient,
  entry: Omit<OwnerActivityLogInput, "summary"> & { reason: string },
): Promise<{ logged: boolean; migrationPending?: boolean }> {
  return recordOwnerActivity(admin, {
    ...entry,
    summary: `[FAILED] ${entry.reason}`,
  });
}
