import type { SupabaseClient } from "@supabase/supabase-js";

export interface MediaUsageDetail {
  inUse: boolean;
  checked: boolean;
  sources: Array<{
    type: "timeline" | "memory" | "chapter";
    id: string;
    title: string;
  }>;
  error: string | null;
}

const MEDIA_PAYLOAD_KEYS = ["photoSrc", "imagePath", "imageSrc"] as const;

function isMissingRelationError(
  error: { code?: string; message?: string } | null,
  relationName: string,
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes(relationName.toLowerCase()) &&
    (msg.includes("does not exist") || msg.includes("schema cache"))
  );
}

/**
 * Recursively collect every non-empty media reference string inside a JSON
 * payload (checking `photoSrc`, `imagePath`, and `imageSrc` at any depth).
 */
export function extractMediaPathsFromPayload(payload: unknown): string[] {
  const found = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const entry of node) walk(entry);
      return;
    }
    const record = node as Record<string, unknown>;
    for (const key of MEDIA_PAYLOAD_KEYS) {
      const val = record[key];
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed) found.add(trimmed);
      }
    }
    for (const value of Object.values(record)) {
      if (value && typeof value === "object") walk(value);
    }
  };

  walk(payload);
  return Array.from(found).sort();
}

/**
 * Recursively scan a JSON payload for any media-bearing fields matching `path`.
 */
export function payloadReferencesMediaPath(
  payload: unknown,
  path: string,
): boolean {
  return extractMediaPathsFromPayload(payload).includes(path);
}

/**
 * Server-only check: does any database row still reference this storage path?
 *
 * Checks:
 * - `public.timeline_events.image_path`
 * - `public.memories.image_path`
 * - `public.chapter_content.payload` across ALL statuses (`draft`, `published`, `archived`)
 *
 * Fail-closed: if any lookup fails (other than a not-yet-applied
 * `chapter_content` migration), returns `inUse: true` so no file is deleted.
 */
export async function checkMediaPathUsage(
  admin: SupabaseClient,
  path: string,
): Promise<MediaUsageDetail> {
  const [timeline, memories, chapters] = await Promise.all([
    admin.from("timeline_events").select("id, title").eq("image_path", path),
    admin.from("memories").select("id, title, caption").eq("image_path", path),
    admin
      .from("chapter_content")
      .select("id, chapter_slug, status, payload")
      .in("status", ["draft", "published", "archived"]),
  ]);

  if (timeline.error || memories.error) {
    return {
      inUse: true,
      checked: false,
      sources: [],
      error:
        timeline.error?.message ??
        memories.error?.message ??
        "Could not verify timeline or memory references.",
    };
  }

  const chapterTableMissing = isMissingRelationError(
    chapters.error,
    "chapter_content",
  );
  if (chapters.error && !chapterTableMissing) {
    return {
      inUse: true,
      checked: false,
      sources: [],
      error:
        chapters.error.message || "Could not verify chapter CMS references.",
    };
  }

  const sources: MediaUsageDetail["sources"] = [];

  for (const row of timeline.data ?? []) {
    sources.push({
      type: "timeline",
      id: String(row.id),
      title: String(row.title ?? "Timeline event"),
    });
  }

  for (const row of memories.data ?? []) {
    sources.push({
      type: "memory",
      id: String(row.id),
      title: String(row.title || row.caption || "Memory photo"),
    });
  }

  if (!chapterTableMissing) {
    for (const row of chapters.data ?? []) {
      if (payloadReferencesMediaPath(row.payload, path)) {
        sources.push({
          type: "chapter",
          id: `${String(row.chapter_slug)}:${String(row.status)}:${String(row.id)}`,
          title: `${String(row.chapter_slug)} (${String(row.status)})`,
        });
      }
    }
  }

  return {
    inUse: sources.length > 0,
    checked: true,
    sources,
    error: null,
  };
}

export async function isMediaPathInUse(
  admin: SupabaseClient,
  path: string,
): Promise<boolean> {
  const result = await checkMediaPathUsage(admin, path);
  return result.inUse;
}

/**
 * Check if a storage path is currently reserved for deletion by another request.
 * Tolerates an unapplied `media_deletion_reservations` migration.
 */
export async function isMediaReservedForDeletion(
  admin: SupabaseClient,
  path: string,
): Promise<{ reserved: boolean; checkFailed: boolean }> {
  const { data, error } = await admin
    .from("media_deletion_reservations")
    .select("status")
    .eq("path", path)
    .eq("status", "reserved")
    .maybeSingle();

  if (error) {
    if (isMissingRelationError(error, "media_deletion_reservations")) {
      return { reserved: false, checkFailed: false };
    }
    return { reserved: true, checkFailed: true };
  }

  return { reserved: Boolean(data), checkFailed: false };
}
