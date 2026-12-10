import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only check: does any database row still use this storage path?
 *
 * Cleanup must never remove a photo that a saved timeline event or memory uses.
 * If the query fails, this returns true (fail closed) so no file is removed.
 */
export async function isMediaPathInUse(
  admin: SupabaseClient,
  path: string,
): Promise<boolean> {
  const [timeline, memories] = await Promise.all([
    admin.from("timeline_events").select("id").eq("image_path", path).limit(1),
    admin.from("memories").select("id").eq("image_path", path).limit(1),
  ]);

  if (timeline.error || memories.error) {
    return true;
  }

  return (timeline.data?.length ?? 0) > 0 || (memories.data?.length ?? 0) > 0;
}
