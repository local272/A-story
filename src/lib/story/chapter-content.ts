import { isValidStoryMediaPath } from "@/lib/media/storage-path";
import {
  createDefaultBirthdayCakeJourneyPhotos,
  type BirthdayCakeContent,
} from "@/lib/adventures/birthday-cake-data";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";
import {
  CMS_MANAGED_CHAPTER_SLUGS,
  findSampleFixtureMatches,
  getDefaultChapterContent,
  validateChapterForPublish,
  validateChapterPayload,
  type AnyChapterPayload,
  type ChapterContentMap,
  type CmsManagedChapterSlug,
} from "@/lib/owner/chapter-schemas";
import type { PhotoPuzzleContent } from "@/lib/adventures/types";
import type { VirtualGiftsContent } from "@/lib/adventures/planned-chapters-data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const STORY_MEDIA_BUCKET = "story-media";
export const CH13_SIGNED_URL_TTL_SECONDS = 3600;

export type Ch13SignedUrlCreator = (
  paths: string[],
  expiresInSec: number,
) => Promise<Map<string, string>>;

async function defaultCreateCh13SignedUrls(
  paths: string[],
  expiresInSec: number,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (paths.length === 0) return map;

  const admin = createSupabaseAdminClient();
  if (!admin) return map;

  const { data, error } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrls(paths, expiresInSec);

  if (error || !data) return map;

  for (const row of data) {
    if (row.path && row.signedUrl && !row.error) {
      map.set(row.path, row.signedUrl);
    }
  }
  return map;
}

/**
 * Resolves server-side signed URLs for enabled, valid story-media paths in Chapter 13.
 * Never persists signed URLs and preserves all 19 ordered slots.
 */
export async function resolveBirthdayCakeSignedPhotos(
  content: BirthdayCakeContent | null | undefined,
  createSignedUrlsFn: Ch13SignedUrlCreator = defaultCreateCh13SignedUrls,
): Promise<{
  content: BirthdayCakeContent | null;
  photos: Chapter13MemoryPhoto[];
  expiresAt: string;
}> {
  const expiresAt = new Date(
    Date.now() + CH13_SIGNED_URL_TTL_SECONDS * 1000,
  ).toISOString();

  if (!content) {
    return { content: null, photos: [], expiresAt };
  }

  const baseSlots = (
    content.journeyPhotos?.length
      ? content.journeyPhotos
      : createDefaultBirthdayCakeJourneyPhotos()
  )
    .slice()
    .sort((a, b) => a.order - b.order);

  const uniquePaths = Array.from(
    new Set(
      baseSlots
        .filter((slot) => slot.enabled && isValidStoryMediaPath(slot.imagePath))
        .map((slot) => slot.imagePath),
    ),
  );

  let signedMap = new Map<string, string>();
  try {
    const result = await createSignedUrlsFn(
      uniquePaths,
      CH13_SIGNED_URL_TTL_SECONDS,
    );
    if (result instanceof Map) {
      signedMap = result;
    }
  } catch {
    signedMap = new Map<string, string>();
  }

  const resolvedSlots = baseSlots.map((slot) => {
    const canSign = slot.enabled && isValidStoryMediaPath(slot.imagePath);
    const signedUrl = canSign ? (signedMap.get(slot.imagePath) ?? "") : "";
    return {
      ...slot,
      signedUrl,
    };
  });

  const photos: Chapter13MemoryPhoto[] = resolvedSlots.map((slot) => ({
    id: slot.id,
    order: slot.order,
    signedUrl: slot.signedUrl ?? "",
    alt: slot.alt,
    caption: slot.caption || undefined,
    enabled: slot.enabled,
  }));

  return {
    content: {
      ...content,
      journeyPhotos: resolvedSlots,
    },
    photos,
    expiresAt,
  };
}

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

/**
 * Guest-side defaults. Chapter 13 has no guest fallback: unpublished sample
 * copy must not be serialized into guest responses. Owner editing keeps using
 * buildDefaultStaticChapters().
 */
export function buildGuestDefaultStaticChapters(): {
  chapters: StaticChapterContentBundle;
  meta: StaticChapterMetaBundle;
} {
  const { chapters, meta } = buildDefaultStaticChapters();
  delete (chapters as Record<string, unknown>)["birthday-cake"];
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

async function resolveVirtualGiftsSignedImages(
  content: VirtualGiftsContent,
): Promise<VirtualGiftsContent> {
  const paths = content.gifts
    .map((g) => g.imagePath)
    .filter((p): p is string => isValidStoryMediaPath(p));
  if (paths.length === 0) return content;

  const signedMap = await defaultCreateCh13SignedUrls(paths, 3600);
  if (signedMap.size === 0) return content;

  return {
    ...content,
    gifts: content.gifts.map((g) =>
      g.imagePath && signedMap.has(g.imagePath)
        ? { ...g, signedUrl: signedMap.get(g.imagePath) }
        : g,
    ),
  };
}

export interface PublishedRowEvaluation {
  ok: boolean;
  data?: AnyChapterPayload;
  meta: StaticChapterMetaBundle[CmsManagedChapterSlug];
}

/**
 * Validates a published chapter_content row and rejects any sample flag,
 * sample fixture copy, or (for Chapter 13) incomplete publish requirements.
 */
export function evaluatePublishedChapterRow(
  slug: CmsManagedChapterSlug,
  row: { version: unknown; is_sample_content: unknown; payload: unknown },
): PublishedRowEvaluation {
  const version = Number(row.version);

  if (Boolean(row.is_sample_content)) {
    return {
      ok: false,
      meta: {
        state: "invalid",
        version,
        isSampleContent: true,
        error: "Published row is still flagged as sample content.",
      },
    };
  }

  const validation = validateChapterPayload(slug, row.payload);
  if (!validation.ok || !validation.data) {
    return {
      ok: false,
      meta: {
        state: "invalid",
        version,
        isSampleContent: true,
        error: validation.errors[0] ?? "Published payload failed validation.",
      },
    };
  }

  const payloadIsSample =
    typeof row.payload === "object" &&
    row.payload !== null &&
    "isSampleContent" in row.payload &&
    (row.payload as { isSampleContent?: unknown }).isSampleContent === true;
  if (payloadIsSample || (validation.data as { isSampleContent?: boolean }).isSampleContent) {
    return {
      ok: false,
      meta: {
        state: "invalid",
        version,
        isSampleContent: true,
        error: "Published payload is still marked as sample content.",
      },
    };
  }

  const sampleMatches = findSampleFixtureMatches(slug, validation.data);
  if (sampleMatches.length > 0) {
    return {
      ok: false,
      meta: {
        state: "invalid",
        version,
        isSampleContent: true,
        error: sampleMatches[0],
      },
    };
  }

  if (slug === "birthday-cake") {
    const pubCheck = validateChapterForPublish(slug, validation.data, false);
    if (!pubCheck.ok || !pubCheck.data) {
      return {
        ok: false,
        meta: {
          state: "invalid",
          version,
          isSampleContent: true,
          error: pubCheck.errors[0] ?? "Chapter 13 published content is incomplete.",
        },
      };
    }
    return {
      ok: true,
      data: pubCheck.data,
      meta: {
        state: "published",
        version,
        isSampleContent: false,
        error: null,
      },
    };
  }

  return {
    ok: true,
    data: validation.data,
    meta: {
      state: "published",
      version,
      isSampleContent: false,
      error: null,
    },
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
  const { chapters, meta } = buildGuestDefaultStaticChapters();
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

  let rows: unknown = null;
  let error: { code?: string; message?: string } | null = null;
  try {
    const result = await admin
      .from("chapter_content")
      .select("chapter_slug, version, payload, is_sample_content")
      .eq("status", "published")
      .in("chapter_slug", [...CMS_MANAGED_CHAPTER_SLUGS]);
    rows = result.data;
    error = (result.error as { code?: string; message?: string } | null) ?? null;
  } catch {
    error = { message: "Could not load published chapter content." };
  }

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

  if (rows !== null && !Array.isArray(rows)) {
    for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
      meta[slug] = {
        state: "error",
        version: null,
        isSampleContent: true,
        error: "Unexpected chapter content response.",
      };
    }
    return { chapters, meta };
  }

  for (const rawRow of (rows ?? []) as unknown[]) {
    if (!rawRow || typeof rawRow !== "object") continue;
    const row = rawRow as {
      chapter_slug?: unknown;
      version?: unknown;
      is_sample_content?: unknown;
      payload?: unknown;
    };
    const slug = String(row.chapter_slug) as CmsManagedChapterSlug;
    if (!CMS_MANAGED_CHAPTER_SLUGS.includes(slug)) continue;

    const evaluated = evaluatePublishedChapterRow(slug, {
      version: row.version,
      is_sample_content: row.is_sample_content,
      payload: row.payload,
    });
    if (!evaluated.ok || !evaluated.data) {
      if (slug === "birthday-cake") {
        delete (chapters as Record<string, unknown>)[slug];
      }
      meta[slug] = evaluated.meta;
      continue;
    }

    let resolved = evaluated.data;
    if (slug === "photo-puzzle") {
      resolved = await resolvePhotoPuzzleSignedSrc(resolved as PhotoPuzzleContent);
    } else if (slug === "virtual-gifts") {
      resolved = await resolveVirtualGiftsSignedImages(resolved as VirtualGiftsContent);
    } else if (slug === "birthday-cake") {
      const signed = await resolveBirthdayCakeSignedPhotos(
        resolved as BirthdayCakeContent,
      );
      if (!signed.content) {
        delete (chapters as Record<string, unknown>)[slug];
        meta[slug] = {
          ...evaluated.meta,
          state: "invalid",
          isSampleContent: true,
          error: "Chapter 13 published content could not be resolved.",
        };
        continue;
      }
      resolved = signed.content;
    }

    (chapters as Record<string, unknown>)[slug] = resolved;
    meta[slug] = evaluated.meta;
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

  let rows: unknown = null;
  let error: { code?: string; message?: string } | null = null;
  try {
    const result = await admin
      .from("chapter_content")
      .select("chapter_slug, status, version, payload, is_sample_content")
      .in("status", ["draft", "published"])
      .in("chapter_slug", [...CMS_MANAGED_CHAPTER_SLUGS]);
    rows = result.data;
    error = (result.error as { code?: string; message?: string } | null) ?? null;
  } catch {
    error = { message: "Could not load chapter content." };
  }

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

  if (rows !== null && !Array.isArray(rows)) {
    for (const slug of CMS_MANAGED_CHAPTER_SLUGS) {
      meta[slug].state = "error";
      meta[slug].error = "Unexpected chapter content response.";
    }
    return { drafts, published, meta };
  }

  for (const rawRow of (rows ?? []) as unknown[]) {
    if (!rawRow || typeof rawRow !== "object") continue;
    const row = rawRow as {
      chapter_slug?: unknown;
      status?: unknown;
      version?: unknown;
      payload?: unknown;
      is_sample_content?: unknown;
    };
    const slug = String(row.chapter_slug) as CmsManagedChapterSlug;
    if (!CMS_MANAGED_CHAPTER_SLUGS.includes(slug)) continue;
    const validation = validateChapterPayload(slug, row.payload);
    if (!validation.ok || !validation.data) continue;

    let resolved = validation.data;
    if (slug === "photo-puzzle") {
      resolved = await resolvePhotoPuzzleSignedSrc(resolved as PhotoPuzzleContent);
    } else if (slug === "virtual-gifts") {
      resolved = await resolveVirtualGiftsSignedImages(resolved as VirtualGiftsContent);
    } else if (slug === "birthday-cake") {
      resolved =
        (await resolveBirthdayCakeSignedPhotos(resolved as BirthdayCakeContent))
          .content ?? resolved;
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
