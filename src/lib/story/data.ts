import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  LoveReasonItem,
  MemoryItem,
  StoryContentBundle,
  TimelineEventItem,
} from "@/lib/story/types";
import {
  getOwnerQuizContent,
  getPublishedQuizContent,
} from "@/lib/quiz/content";
import {
  getOwnerStaticChapters,
  getPublishedStaticChapters,
} from "@/lib/story/chapter-content";
import {
  getOwnerPlannedChapters,
  getPublishedPlannedChapters,
} from "@/lib/owner/planned-chapters-store";

export const STORY_MEDIA_BUCKET = "story-media";

async function signMediaPaths(
  paths: Array<string | null | undefined>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniquePaths = Array.from(
    new Set(paths.filter((p): p is string => Boolean(p && p.trim()))),
  );
  if (uniquePaths.length === 0) return map;

  const admin = createSupabaseAdminClient();
  if (!admin) return map;

  const { data, error } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrls(uniquePaths, 3600);

  if (error || !data) return map;

  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      map.set(entry.path, entry.signedUrl);
    }
  }
  return map;
}

async function fetchStoryBundle(
  publishedOnly: boolean,
): Promise<StoryContentBundle> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      timeline: [],
      memories: [],
      reasons: [],
      quiz: null,
      quizError: "Database is not configured.",
    };
  }

  let timelineQuery = admin
    .from("timeline_events")
    .select(
      "id, title, event_date, description, image_path, sort_order, is_published, updated_at",
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  let memoriesQuery = admin
    .from("memories")
    .select(
      "id, title, caption, description, memory_date, image_path, sort_order, is_published, updated_at",
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  let reasonsQuery = admin
    .from("love_reasons")
    .select("id, reason_number, title, message, is_published, updated_at")
    .order("reason_number", { ascending: true });

  if (publishedOnly) {
    timelineQuery = timelineQuery.eq("is_published", true);
    memoriesQuery = memoriesQuery.eq("is_published", true);
    reasonsQuery = reasonsQuery.eq("is_published", true);
  }

  const [timelineRes, memoriesRes, reasonsRes] = await Promise.all([
    timelineQuery,
    memoriesQuery,
    reasonsQuery,
  ]);

  const timelineRows = timelineRes.error ? [] : (timelineRes.data ?? []);
  const memoryRows = memoriesRes.error ? [] : (memoriesRes.data ?? []);
  const reasonRows = reasonsRes.error ? [] : (reasonsRes.data ?? []);

  const signedUrls = await signMediaPaths([
    ...timelineRows.map((r) => r.image_path as string | null),
    ...memoryRows.map((r) => r.image_path as string | null),
  ]);

  const timeline: TimelineEventItem[] = timelineRows.map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ""),
    eventDate: String(row.event_date ?? ""),
    description: String(row.description ?? ""),
    imagePath: row.image_path ? String(row.image_path) : null,
    imageUrl: row.image_path
      ? (signedUrls.get(String(row.image_path)) ?? null)
      : null,
    sortOrder: Number(row.sort_order ?? 0),
    isPublished: Boolean(row.is_published),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  }));

  const memories: MemoryItem[] = memoryRows.map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ""),
    caption: String(row.caption ?? ""),
    description: String(row.description ?? ""),
    memoryDate: String(row.memory_date ?? ""),
    imagePath: String(row.image_path ?? ""),
    imageUrl: row.image_path
      ? (signedUrls.get(String(row.image_path)) ?? null)
      : null,
    sortOrder: Number(row.sort_order ?? 0),
    isPublished: Boolean(row.is_published),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  }));

  const reasons: LoveReasonItem[] = reasonRows.map((row) => ({
    id: String(row.id),
    reasonNumber: Number(row.reason_number),
    title: String(row.title ?? ""),
    message: String(row.message ?? ""),
    isPublished: Boolean(row.is_published),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  }));

  const [
    publishedQuiz,
    ownerQuiz,
    publishedStatic,
    ownerStatic,
    publishedPlanned,
    ownerPlanned,
  ] = await Promise.all([
    getPublishedQuizContent(),
    publishedOnly ? Promise.resolve(null) : getOwnerQuizContent(),
    publishedOnly ? getPublishedStaticChapters() : Promise.resolve(null),
    publishedOnly ? Promise.resolve(null) : getOwnerStaticChapters(),
    publishedOnly ? getPublishedPlannedChapters() : Promise.resolve(null),
    publishedOnly ? Promise.resolve(null) : getOwnerPlannedChapters(),
  ]);

  const quiz = publishedOnly
    ? (publishedQuiz?.content ?? null)
    : (ownerQuiz?.draft ?? null);
  const quizError = publishedOnly
    ? (publishedQuiz?.error ?? null)
    : (ownerQuiz?.error ?? null);

  if (quizError) {
    console.error("Failed to load quiz content:", quizError);
  }

  return {
    timeline,
    memories,
    reasons,
    quiz,
    quizError,
    publishedQuiz: publishedQuiz?.content ?? null,
    staticChapters: publishedOnly
      ? publishedStatic?.chapters
      : ownerStatic?.published,
    staticChapterDrafts: publishedOnly ? undefined : ownerStatic?.drafts,
    staticChapterMeta: publishedOnly
      ? publishedStatic?.meta
      : ownerStatic?.meta,
    plannedChapters: publishedOnly
      ? publishedPlanned?.chapters
      : ownerPlanned?.published,
    plannedChapterDrafts: publishedOnly ? undefined : ownerPlanned?.drafts,
    plannedChapterMeta: publishedOnly
      ? publishedPlanned?.meta
      : ownerPlanned?.meta,
  };
}

export async function getPublishedStoryContent(): Promise<StoryContentBundle> {
  return fetchStoryBundle(true);
}

export async function getOwnerStoryContent(): Promise<StoryContentBundle> {
  return fetchStoryBundle(false);
}
