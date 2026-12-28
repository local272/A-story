import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_CHAPTER_DESIGN_METADATA,
  DEFAULT_GLOBAL_DESIGN_SETTINGS,
  validateChapterDesignMetadata,
  validateGlobalDesignSettings,
  type ChapterDesignMetadata,
  type GlobalDesignSettings,
} from "@/lib/owner/design-tokens";

export * from "@/lib/owner/design-tokens";

export interface ChapterSettingsRecord {
  chapterSlug: string;
  displayTitle: string | null;
  displaySubtitle: string | null;
  isVisible: boolean;
  design: ChapterDesignMetadata;
  updatedAt: string | null;
}

export function isMissingSettingsRelationError(
  error: { code?: string; message?: string } | null,
  tableName: string,
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes(tableName) &&
    (msg.includes("does not exist") || msg.includes("schema cache"))
  );
}

export async function getPublishedDesignSettings(): Promise<{
  settings: GlobalDesignSettings;
  migrationPending: boolean;
}> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { settings: { ...DEFAULT_GLOBAL_DESIGN_SETTINGS }, migrationPending: true };
  }

  const { data, error } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", "global")
    .maybeSingle();

  if (error) {
    return {
      settings: { ...DEFAULT_GLOBAL_DESIGN_SETTINGS },
      migrationPending: isMissingSettingsRelationError(error, "site_design_settings"),
    };
  }

  const rawSettings =
    data?.settings &&
    typeof data.settings === "object" &&
    !Array.isArray(data.settings)
      ? (data.settings as Record<string, unknown>)
      : {};
  const {
    plannedChapters: _ignoredPlanned,
    ownerWorkspace: _ignoredWorkspace,
    ...designOnly
  } = rawSettings;
  void _ignoredPlanned;
  void _ignoredWorkspace;

  const validated = validateGlobalDesignSettings(designOnly);
  return {
    settings: validated.ok ? validated.data : { ...DEFAULT_GLOBAL_DESIGN_SETTINGS },
    migrationPending: false,
  };
}

export async function getChapterSettingsMap(): Promise<{
  map: Map<string, ChapterSettingsRecord>;
  migrationPending: boolean;
}> {
  const map = new Map<string, ChapterSettingsRecord>();
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { map, migrationPending: true };
  }

  const { data, error } = await admin
    .from("chapter_settings")
    .select("chapter_slug, display_title, display_subtitle, is_visible, metadata, updated_at");

  if (error) {
    return {
      map,
      migrationPending: isMissingSettingsRelationError(error, "chapter_settings"),
    };
  }

  for (const row of data ?? []) {
    const slug = String(row.chapter_slug);
    const metaCheck = validateChapterDesignMetadata(row.metadata);
    map.set(slug, {
      chapterSlug: slug,
      displayTitle: row.display_title ? String(row.display_title) : null,
      displaySubtitle: row.display_subtitle ? String(row.display_subtitle) : null,
      isVisible: row.is_visible !== false,
      design: metaCheck.ok ? metaCheck.data : { ...DEFAULT_CHAPTER_DESIGN_METADATA },
      updatedAt: row.updated_at ? String(row.updated_at) : null,
    });
  }

  return { map, migrationPending: false };
}
