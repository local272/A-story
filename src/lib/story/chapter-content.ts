import { isValidStoryMediaPath } from "@/lib/media/storage-path";
import {
  CMS_MANAGED_CHAPTER_SLUGS,
  getDefaultChapterContent,
  validateChapterPayload,
  type ChapterContentMap,
  type CmsManagedChapterSlug,
} from "@/lib/owner/chapter-schemas";
import type { PhotoPuzzleContent } from "@/lib/adventures/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const STORY_MEDIA_BUCKET = "story-media";

export type ChapterContentLoadState =
  | "published"
  | "static-fallback"
  | "migration-pending"
  | "invalid"
  | "error";

export interface LoadedChapterEntry<S extends CmsManagedChapterSlug = CmsManagedChapterSlug> {
  slug: S;
  content: ChapterContentMap[S];
  state: ChapterContentLoadState;
  version: number | null;
  error?: string | null;
}

export type StaticChapterContentBundle = {
  [K in CmsManagedChapterSlug]: ChapterContentMap[K];
};

export type StaticChapterMetaBundle = {
  [K in CmsManagedChapterSlug]: {
    state: ChapterContentLoadState;
    version: number | null;
    isSampleContent: boolean;
    error: string | null;
  };
};

export function buildDefaultStaticChapters(): {
  chapters: StaticChapterContentBundle;
  meta: StaticChapterMetaBundle;
} {
  const chapters = {} as StaticChapterContentBundle;
  const meta = {} as StaticChapterMetaBundle;

  for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
    (chapters as Record<string, unknown>)[slug] = getDefaultChapterContent(slug);
    meta[slug] = {
      state: "static-fallback",
      version: null,
      isSampleContent: true,
      error: null,
    };
  }

  return { chapters, meta };
}

function isMissingChapterRelationError(
  error: { code?: string; message?: string } | null,
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("chapter_content") && (msg.includes("does not exist") || msg.includes("schema cache"));
}

async function resolvePhotoPuzzleSignedSrc(
  content: PhotoPuzzleContent,
): Promise<PhotoPuzzleContent> {
  if (!isValidStoryMediaPath(content.photoSrc)) {
    return content;
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return content;

  const { data, error } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(content.photoSrc, 3600);

  if (error || !data?.signedUrl) {
    return content;
  }

  return {
    ...content,
    photoSrc: data.signedUrl,
  };
}

/**
 * Load ONLY currently published, schema-validated chapter content for guests.
 * Never returns drafts or archived versions. Distinguishes missing migration
 * from permission/database errors and invalid payloads.
 */
export async function getPublishedStaticChapters(): Promise<{
  chapters: StaticChapterContentBundle;
  meta: StaticChapterMetaBundle;
}> {
  const { chapters, meta } = buildDefaultStaticChapters();
  const admin = createSupabaseAdminClient();
  if (!admin) {
    for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
      meta[slug] = {
        state: "error",
        version: null,
        isSampleContent: true,
        error: "Database is not configured.",
      };
    }
    return { chapters, meta };
  }

  const { data: rows, error } = await admin
    .from("chapter_content")
    .select("chapter_slug, version, payload, is_sample_content")
    .eq("status", "published")
    .in("chapter_slug", [...CMS_MANAGED_CHAPTER_SLUGS]);

  if (error) {
    const state: ChapterContentLoadState = isMissingChapterRelationError(error)
      ? "migration-pending"
      : "error";
    for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
      meta[slug] = {
        state,
        version: null,
        isSampleContent: true,
        error:
          state === "migration-pending"
            ? "chapter_content migration has not been applied."
            : error.message || "Could not load published chapter content.",
      };
    }
    return { chapters, meta };
  }

  for (const row of rows ?? []) {
    const slug = String(row.chapter_slug) as CmsManagedChapterSlug;
    if (!CMS_MANAGED_CHAPTER_SLUGS.includes(slug)) continue;

    // Never expose sample rows as genuine published content.
    if (Boolean(row.is_sample_content)) {
      meta[slug] = {
        state: "invalid",
        version: Number(row.version),
        isSampleContent: true,
        error: "Published row is still flagged as sample content.",
      };
      continue;
    }

    const validation = validateChapterPayload(slug, row.payload);
    if (!validation.ok || !validation.data) {
      meta[slug] = {
        state: "invalid",
        version: Number(row.version),
        isSampleContent: true,
        error: validation.errors[0] ?? "Published payload failed validation.",
      };
      continue;
    }

    let resolved = validation.data;
    if (slug === "photo-puzzle") {
      resolved = await resolvePhotoPuzzleSignedSrc(resolved as PhotoPuzzleContent);
    }

    (chapters as Record<string, unknown>)[slug] = resolved;
    meta[slug] = {
      state: "published",
      version: Number(row.version),
      isSampleContent: false,
      error: null,
    };
  }

  return { chapters, meta };
}

/**
 * Load owner drafts AND published rows for Owner Studio & Preview Studio.
 * Owner-only helper — never call for guest responses.
 */
export async function getOwnerStaticChapters(): Promise<{
  drafts: StaticChapterContentBundle;
  published: StaticChapterContentBundle;
  meta: StaticChapterMetaBundle;
}> {
  const { chapters: drafts, meta } = buildDefaultStaticChapters();
  const { chapters: published } = buildDefaultStaticChapters();

  const admin = createSupabaseAdminClient();
  if (!admin) {
    for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
      meta[slug].state = "error";
      meta[slug].error = "Database is not configured.";
    }
    return { drafts, published, meta };
  }

  const { data: rows, error } = await admin
    .from("chapter_content")
    .select("chapter_slug, status, version, payload, is_sample_content")
    .in("status", ["draft", "published"])
    .in("chapter_slug", [...CMS_MANAGED_CHAPTER_SLUGS]);

  if (error) {
    const state: ChapterContentLoadState = isMissingChapterRelationError(error)
      ? "migration-pending"
      : "error";
    for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
      meta[slug].state = state;
      meta[slug].error =
        state === "migration-pending"
          ? "chapter_content migration has not been applied."
          : error.message || "Could not load chapter content.";
    }
    return { drafts, published, meta };
  }

  for (const row of rows ?? []) {
    const slug = String(row.chapter_slug) as CmsManagedChapterSlug;
    if (!CMS_MANAGED_CHAPTER_SLUGS.includes(slug)) continue;
    const validation = validateChapterPayload(slug, row.payload);
    if (!validation.ok || !validation.data) continue;

    let resolved = validation.data;
    if (slug === "photo-puzzle") {
      resolved = await resolvePhotoPuzzleSignedSrc(resolved as PhotoPuzzleContent);
    }

    if (row.status === "draft") {
      (drafts as Record<string, unknown>)[slug] = resolved;
    } else if (row.status === "published") {
      (published as Record<string, unknown>)[slug] = resolved;
      meta[slug] = {
        state: "published",
        version: Number(row.version),
        isSampleContent: Boolean(row.is_sample_content),
        error: null,
      };
    }
  }

  return { drafts, published, meta };
}
