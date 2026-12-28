export type QualitySeverity = "error" | "warning" | "ok";

export interface QualityIssue {
  id: string;
  chapterOrder: number;
  chapterSlug: string;
  chapterTitle: string;
  workspace: string;
  severity: QualitySeverity;
  category:
    | "missing-content"
    | "sample-content"
    | "duplicate-content"
    | "media"
    | "not-published";
  message: string;
}

export interface QualityReport {
  checkedChapters: number;
  errorCount: number;
  warningCount: number;
  cleanCount: number;
  issues: QualityIssue[];
}

export interface QualityBundleInput {
  timeline: Array<{
    id: string;
    title: string;
    imagePath: string | null;
    imageUrl: string | null;
    isPublished: boolean;
  }>;
  memories: Array<{
    id: string;
    title: string;
    caption: string;
    imagePath: string;
    imageUrl: string | null;
    isPublished: boolean;
  }>;
  reasons: Array<{
    id: string;
    reasonNumber: number;
    title: string;
    message: string;
    isPublished: boolean;
  }>;
  quiz: {
    isSampleContent?: boolean;
    questions: Array<{ id: string; prompt: string }>;
  } | null;
  hasPublishedQuiz?: boolean;
  staticChapterDrafts?: Record<string, unknown>;
  staticChapterMeta?: Record<
    string,
    { state?: string; isSampleContent?: boolean; error?: string | null }
  >;
  plannedChapterDrafts?: Record<string, unknown>;
  plannedChapterMeta?: Record<
    string,
    { state?: string; isSampleContent?: boolean }
  >;
  brokenMediaPaths?: string[];
}

const INCLUDED_CHAPTERS: Array<{
  order: number;
  slug: string;
  title: string;
  workspace: string;
}> = [
  { order: 1, slug: "relationship-timeline", title: "Our Timeline", workspace: "timeline" },
  { order: 2, slug: "memories-gallery", title: "Our Photos", workspace: "memories" },
  { order: 3, slug: "ten-reasons", title: "Ten Reasons I Love You", workspace: "reasons" },
  { order: 4, slug: "story-quiz", title: "The Story of Us Quiz", workspace: "quiz" },
  { order: 5, slug: "treasure-hunt", title: "Garden Treasure Hunt", workspace: "treasure-hunt" },
  { order: 6, slug: "photo-puzzle", title: "Our Photo Puzzle", workspace: "photo-puzzle" },
  { order: 7, slug: "scratch-cards", title: "Scratch Cards", workspace: "scratch-cards" },
  { order: 8, slug: "wheel-of-wishes", title: "Surprise Wheel", workspace: "wheel-of-wishes" },
  { order: 9, slug: "our-constellation", title: "Our Constellation", workspace: "our-constellation" },
  { order: 10, slug: "personal-letter", title: "Love Puzzle", workspace: "personal-letter" },
  { order: 11, slug: "open-when-letters", title: "Open When Letters", workspace: "open-when-letters" },
  { order: 12, slug: "virtual-gifts", title: "Little Gifts for You", workspace: "virtual-gifts" },
  { order: 14, slug: "confetti-fireworks", title: "Confetti & Fireworks", workspace: "confetti-fireworks" },
  { order: 15, slug: "final-birthday-message", title: "One Last Birthday Note", workspace: "final-birthday-message" },
  { order: 16, slug: "future-chapter", title: "Something Special Waiting", workspace: "future-chapter" },
  { order: 17, slug: "will-you-marry-me", title: "Will You Marry Me?", workspace: "will-you-marry-me" },
];

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const raw of values) {
    const norm = raw.trim().toLowerCase();
    if (!norm) continue;
    if (seen.has(norm)) dupes.add(raw.trim());
    else seen.add(norm);
  }
  return Array.from(dupes);
}

export function runContentQualityCheck(bundle: QualityBundleInput): QualityReport {
  const issues: QualityIssue[] = [];
  const brokenSet = new Set(bundle.brokenMediaPaths ?? []);

  // Ch 1: Timeline
  const pubTimeline = bundle.timeline.filter((t) => t.isPublished);
  if (pubTimeline.length === 0) {
    issues.push({
      id: "ch1-none",
      chapterOrder: 1,
      chapterSlug: "relationship-timeline",
      chapterTitle: "Our Timeline",
      workspace: "timeline",
      severity: "error",
      category: "not-published",
      message: "No published timeline milestones yet.",
    });
  }
  for (const t of pubTimeline) {
    if (t.imagePath && (!t.imageUrl || brokenSet.has(t.imagePath))) {
      issues.push({
        id: `ch1-media-${t.id}`,
        chapterOrder: 1,
        chapterSlug: "relationship-timeline",
        chapterTitle: "Our Timeline",
        workspace: "timeline",
        severity: "error",
        category: "media",
        message: `Milestone "${t.title}" references missing/broken media "${t.imagePath}".`,
      });
    }
  }
  const dupTimeline = findDuplicates(bundle.timeline.map((t) => t.title));
  if (dupTimeline.length > 0) {
    issues.push({
      id: "ch1-dup",
      chapterOrder: 1,
      chapterSlug: "relationship-timeline",
      chapterTitle: "Our Timeline",
      workspace: "timeline",
      severity: "warning",
      category: "duplicate-content",
      message: `Duplicate timeline milestone title(s): ${dupTimeline.join(", ")}.`,
    });
  }

  // Ch 2: Memories
  const pubMemories = bundle.memories.filter((m) => m.isPublished);
  if (pubMemories.length === 0) {
    issues.push({
      id: "ch2-none",
      chapterOrder: 2,
      chapterSlug: "memories-gallery",
      chapterTitle: "Our Photos",
      workspace: "memories",
      severity: "error",
      category: "not-published",
      message: "No published memory photographs yet.",
    });
  }
  for (const m of pubMemories) {
    if (!m.imageUrl || brokenSet.has(m.imagePath)) {
      issues.push({
        id: `ch2-media-${m.id}`,
        chapterOrder: 2,
        chapterSlug: "memories-gallery",
        chapterTitle: "Our Photos",
        workspace: "memories",
        severity: "error",
        category: "media",
        message: `Memory "${m.title || m.caption || m.id}" has missing/broken media "${m.imagePath}".`,
      });
    }
  }

  // Ch 3: Ten Reasons
  const pubReasons = bundle.reasons.filter((r) => r.isPublished);
  if (pubReasons.length < 10) {
    issues.push({
      id: "ch3-incomplete",
      chapterOrder: 3,
      chapterSlug: "ten-reasons",
      chapterTitle: "Ten Reasons I Love You",
      workspace: "reasons",
      severity: pubReasons.length === 0 ? "error" : "warning",
      category: "missing-content",
      message: `${pubReasons.length}/10 reasons are published.`,
    });
  }
  const dupReasons = findDuplicates(bundle.reasons.map((r) => r.message));
  if (dupReasons.length > 0) {
    issues.push({
      id: "ch3-dup",
      chapterOrder: 3,
      chapterSlug: "ten-reasons",
      chapterTitle: "Ten Reasons I Love You",
      workspace: "reasons",
      severity: "warning",
      category: "duplicate-content",
      message: "Two or more Love Reasons have identical messages.",
    });
  }

  // Ch 4: Quiz
  if (!bundle.hasPublishedQuiz) {
    issues.push({
      id: "ch4-unpub",
      chapterOrder: 4,
      chapterSlug: "story-quiz",
      chapterTitle: "The Story of Us Quiz",
      workspace: "quiz",
      severity: "warning",
      category: "not-published",
      message: "Chapter 4 Quiz does not have a published version yet.",
    });
  }
  if (bundle.quiz) {
    const dupPrompts = findDuplicates(bundle.quiz.questions.map((q) => q.prompt));
    if (dupPrompts.length > 0) {
      issues.push({
        id: "ch4-dup",
        chapterOrder: 4,
        chapterSlug: "story-quiz",
        chapterTitle: "The Story of Us Quiz",
        workspace: "quiz",
        severity: "warning",
        category: "duplicate-content",
        message: "Duplicate quiz question prompt detected.",
      });
    }
  }

  // Ch 5-12 & 14
  for (const ch of INCLUDED_CHAPTERS.filter((c) => c.order >= 5 && c.order <= 14)) {
    const meta = bundle.staticChapterMeta?.[ch.slug];
    const draft = bundle.staticChapterDrafts?.[ch.slug] as
      | Record<string, unknown>
      | undefined;

    if (meta?.state !== "published") {
      issues.push({
        id: `${ch.slug}-unpub`,
        chapterOrder: ch.order,
        chapterSlug: ch.slug,
        chapterTitle: ch.title,
        workspace: ch.workspace,
        severity: "warning",
        category: "not-published",
        message: "No published database version yet (using draft/default fallback).",
      });
    }
    if (meta?.isSampleContent || draft?.isSampleContent === true) {
      issues.push({
        id: `${ch.slug}-sample`,
        chapterOrder: ch.order,
        chapterSlug: ch.slug,
        chapterTitle: ch.title,
        workspace: ch.workspace,
        severity: "warning",
        category: "sample-content",
        message: "Chapter still contains sample/placeholder copy.",
      });
    }
    if (
      ch.slug === "photo-puzzle" &&
      typeof draft?.photoSrc === "string" &&
      (draft.photoSrc === "/flowers/flower-07.png" || brokenSet.has(draft.photoSrc))
    ) {
      issues.push({
        id: "photo-puzzle-img",
        chapterOrder: 6,
        chapterSlug: "photo-puzzle",
        chapterTitle: "Our Photo Puzzle",
        workspace: "photo-puzzle",
        severity: "error",
        category: "media",
        message: "Photo Puzzle uses placeholder or broken image.",
      });
    }
  }

  // Ch 15-17
  for (const ch of INCLUDED_CHAPTERS.filter((c) => c.order >= 15)) {
    const meta = bundle.plannedChapterMeta?.[ch.slug];
    if (meta?.state !== "published") {
      issues.push({
        id: `${ch.slug}-unpub`,
        chapterOrder: ch.order,
        chapterSlug: ch.slug,
        chapterTitle: ch.title,
        workspace: ch.workspace,
        severity: "warning",
        category: "not-published",
        message: "Planned chapter has not been published yet.",
      });
    }
    if (meta?.isSampleContent !== false) {
      issues.push({
        id: `${ch.slug}-sample`,
        chapterOrder: ch.order,
        chapterSlug: ch.slug,
        chapterTitle: ch.title,
        workspace: ch.workspace,
        severity: "warning",
        category: "sample-content",
        message: "Planned chapter still uses sample text.",
      });
    }
  }

  const chaptersWithIssues = new Set(issues.map((i) => i.chapterSlug));
  return {
    checkedChapters: INCLUDED_CHAPTERS.length,
    errorCount: issues.filter((i) => i.severity === "error").length,
    warningCount: issues.filter((i) => i.severity === "warning").length,
    cleanCount: INCLUDED_CHAPTERS.length - chaptersWithIssues.size,
    issues,
  };
}
