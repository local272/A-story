import {
  DEFAULT_GLOBAL_DESIGN_SETTINGS,
  validateGlobalDesignSettings,
} from "@/lib/owner/design-tokens";
import { isMissingSettingsRelationError } from "@/lib/owner/design-settings";
import {
  PLANNED_EDITABLE_SLUGS,
  getDefaultPlannedChapterContent,
  validatePlannedChapterPayload,
  type PlannedChapterContentMap,
  type PlannedEditableSlug,
} from "@/lib/owner/planned-chapter-schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface PlannedChapterStoredState<S extends PlannedEditableSlug> {
  draft: PlannedChapterContentMap[S];
  published: PlannedChapterContentMap[S] | null;
  draftVersion: number;
  publishedVersion: number | null;
  updatedAt: string | null;
}

export type PlannedChapterContentBundle = {
  [K in PlannedEditableSlug]?: PlannedChapterContentMap[K];
};

export type PlannedChapterMetaBundle = {
  [K in PlannedEditableSlug]?: {
    state: "published" | "draft-only" | "default";
    draftVersion: number;
    publishedVersion: number | null;
    isSampleContent: boolean;
  };
};

async function readSiteSettingsJson(): Promise<{
  rawSettings: Record<string, unknown>;
  migrationPending: boolean;
}> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { rawSettings: {}, migrationPending: true };
  }

  const { data, error } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", "global")
    .maybeSingle();

  if (error) {
    return {
      rawSettings: {},
      migrationPending: isMissingSettingsRelationError(
        error,
        "site_design_settings",
      ),
    };
  }

  const rawSettings =
    data?.settings &&
    typeof data.settings === "object" &&
    !Array.isArray(data.settings)
      ? (data.settings as Record<string, unknown>)
      : {};

  return { rawSettings, migrationPending: false };
}

function parsePlannedEntry<S extends PlannedEditableSlug>(
  slug: S,
  rawEntry: unknown,
): PlannedChapterStoredState<S> {
  const defaults = getDefaultPlannedChapterContent(slug);
  if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
    return {
      draft: defaults,
      published: null,
      draftVersion: 0,
      publishedVersion: null,
      updatedAt: null,
    };
  }

  const obj = rawEntry as Record<string, unknown>;
  const draftCheck = validatePlannedChapterPayload(slug, obj.draft);
  const pubCheck =
    obj.published !== undefined && obj.published !== null
      ? validatePlannedChapterPayload(slug, obj.published)
      : null;

  return {
    draft: draftCheck.ok ? draftCheck.data : defaults,
    published: pubCheck && pubCheck.ok ? pubCheck.data : null,
    draftVersion:
      typeof obj.draftVersion === "number" && Number.isFinite(obj.draftVersion)
        ? obj.draftVersion
        : 0,
    publishedVersion:
      typeof obj.publishedVersion === "number" &&
      Number.isFinite(obj.publishedVersion)
        ? obj.publishedVersion
        : null,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : null,
  };
}

export async function getPlannedChapterState<S extends PlannedEditableSlug>(
  slug: S,
): Promise<{
  state: PlannedChapterStoredState<S>;
  migrationPending: boolean;
}> {
  const { rawSettings, migrationPending } = await readSiteSettingsJson();
  const plannedMap =
    rawSettings.plannedChapters &&
    typeof rawSettings.plannedChapters === "object" &&
    !Array.isArray(rawSettings.plannedChapters)
      ? (rawSettings.plannedChapters as Record<string, unknown>)
      : {};

  return {
    state: parsePlannedEntry(slug, plannedMap[slug]),
    migrationPending,
  };
}

export async function savePlannedChapterState<S extends PlannedEditableSlug>(
  slug: S,
  ownerId: string,
  nextEntry: PlannedChapterStoredState<S>,
): Promise<{ ok: true } | { ok: false; error: string; migrationPending?: boolean }> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { ok: false, error: "Database is not configured." };
  }

  const { rawSettings, migrationPending } = await readSiteSettingsJson();
  if (migrationPending) {
    return {
      ok: false,
      migrationPending: true,
      error:
        "Site settings table (20261224100000_site_design_settings.sql) is not applied yet.",
    };
  }

  const existingPlanned =
    rawSettings.plannedChapters &&
    typeof rawSettings.plannedChapters === "object" &&
    !Array.isArray(rawSettings.plannedChapters)
      ? (rawSettings.plannedChapters as Record<string, unknown>)
      : {};

  // Preserve global design fields and ownerWorkspace safely
  const {
    plannedChapters: _ignored,
    ownerWorkspace: existingWorkspace,
    ...designOnly
  } = rawSettings;
  void _ignored;
  const designCheck = validateGlobalDesignSettings(designOnly);
  const baseDesign = designCheck.ok
    ? designCheck.data
    : { ...DEFAULT_GLOBAL_DESIGN_SETTINGS };

  const mergedSettings = {
    ...baseDesign,
    ...(existingWorkspace !== undefined ? { ownerWorkspace: existingWorkspace } : {}),
    plannedChapters: {
      ...existingPlanned,
      [slug]: nextEntry,
    },
  };

  const { error } = await admin
    .from("site_design_settings")
    .upsert(
      {
        id: "global",
        settings: mergedSettings,
        updated_by: ownerId,
      },
      { onConflict: "id" },
    );

  if (error) {
    return { ok: false, error: "Could not save planned chapter content." };
  }

  return { ok: true };
}

export async function getPublishedPlannedChapters(): Promise<{
  chapters: PlannedChapterContentBundle;
  meta: PlannedChapterMetaBundle;
}> {
  const { rawSettings } = await readSiteSettingsJson();
  const plannedMap =
    rawSettings.plannedChapters &&
    typeof rawSettings.plannedChapters === "object" &&
    !Array.isArray(rawSettings.plannedChapters)
      ? (rawSettings.plannedChapters as Record<string, unknown>)
      : {};

  const chapters: PlannedChapterContentBundle = {};
  const meta: PlannedChapterMetaBundle = {};

  for (const slug of PLANNED_EDITABLE_SLUGS) {
    const entry = parsePlannedEntry(slug, plannedMap[slug]);
    if (entry.published) {
      (chapters as Record<string, unknown>)[slug] = entry.published;
      meta[slug] = {
        state: "published",
        draftVersion: entry.draftVersion,
        publishedVersion: entry.publishedVersion,
        isSampleContent: entry.published.isSampleContent,
      };
    } else {
      (chapters as Record<string, unknown>)[slug] =
        getDefaultPlannedChapterContent(slug);
      meta[slug] = {
        state: entry.draftVersion > 0 ? "draft-only" : "default",
        draftVersion: entry.draftVersion,
        publishedVersion: null,
        isSampleContent: true,
      };
    }
  }

  return { chapters, meta };
}

export async function getOwnerPlannedChapters(): Promise<{
  published: PlannedChapterContentBundle;
  drafts: PlannedChapterContentBundle;
  meta: PlannedChapterMetaBundle;
}> {
  const { rawSettings } = await readSiteSettingsJson();
  const plannedMap =
    rawSettings.plannedChapters &&
    typeof rawSettings.plannedChapters === "object" &&
    !Array.isArray(rawSettings.plannedChapters)
      ? (rawSettings.plannedChapters as Record<string, unknown>)
      : {};

  const published: PlannedChapterContentBundle = {};
  const drafts: PlannedChapterContentBundle = {};
  const meta: PlannedChapterMetaBundle = {};

  for (const slug of PLANNED_EDITABLE_SLUGS) {
    const entry = parsePlannedEntry(slug, plannedMap[slug]);
    (drafts as Record<string, unknown>)[slug] = entry.draft;
    (published as Record<string, unknown>)[slug] =
      entry.published ?? getDefaultPlannedChapterContent(slug);
    meta[slug] = {
      state: entry.published
        ? "published"
        : entry.draftVersion > 0
          ? "draft-only"
          : "default",
      draftVersion: entry.draftVersion,
      publishedVersion: entry.publishedVersion,
      isSampleContent: entry.published
        ? entry.published.isSampleContent
        : entry.draft.isSampleContent,
    };
  }

  return { published, drafts, meta };
}
