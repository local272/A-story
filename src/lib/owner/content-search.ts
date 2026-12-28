export type SearchResultStatus = "published" | "draft" | "default";

export interface GlobalSearchResult {
  id: string;
  chapterOrder: number;
  chapterSlug: string;
  chapterTitle: string;
  workspace: string;
  contentType: string;
  status: SearchResultStatus;
  title: string;
  snippet: string;
}

export interface SearchableBundleInput {
  timeline: Array<{
    id: string;
    title: string;
    eventDate: string;
    description: string;
    isPublished: boolean;
  }>;
  memories: Array<{
    id: string;
    title: string;
    caption: string;
    description: string;
    memoryDate: string;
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
    eyebrow: string;
    title: string;
    intro: string;
    closingLine: string;
    questions: Array<{
      id: string;
      prompt: string;
      options: Array<{ id: string; label: string }>;
    }>;
  } | null;
  publishedQuiz?: {
    title: string;
    questions: Array<{ id: string; prompt: string }>;
  } | null;
  staticChapters?: Record<string, unknown>;
  staticChapterDrafts?: Record<string, unknown>;
  plannedChapters?: Record<string, unknown>;
  plannedChapterDrafts?: Record<string, unknown>;
}

const EXCLUDED_SEARCH_SLUG = "birthday-cake";

const CHAPTER_LABELS: Record<
  string,
  { order: number; title: string; workspace: string }
> = {
  "relationship-timeline": {
    order: 1,
    title: "Our Timeline",
    workspace: "timeline",
  },
  "memories-gallery": {
    order: 2,
    title: "Our Photos",
    workspace: "memories",
  },
  "ten-reasons": {
    order: 3,
    title: "Ten Reasons I Love You",
    workspace: "reasons",
  },
  "story-quiz": {
    order: 4,
    title: "The Story of Us Quiz",
    workspace: "quiz",
  },
  "treasure-hunt": {
    order: 5,
    title: "Garden Treasure Hunt",
    workspace: "treasure-hunt",
  },
  "photo-puzzle": {
    order: 6,
    title: "Our Photo Puzzle",
    workspace: "photo-puzzle",
  },
  "scratch-cards": {
    order: 7,
    title: "Scratch Cards",
    workspace: "scratch-cards",
  },
  "wheel-of-wishes": {
    order: 8,
    title: "Surprise Wheel",
    workspace: "wheel-of-wishes",
  },
  "our-constellation": {
    order: 9,
    title: "Our Constellation",
    workspace: "our-constellation",
  },
  "personal-letter": {
    order: 10,
    title: "Love Puzzle",
    workspace: "personal-letter",
  },
  "open-when-letters": {
    order: 11,
    title: "Open When Letters",
    workspace: "open-when-letters",
  },
  "virtual-gifts": {
    order: 12,
    title: "Little Gifts for You",
    workspace: "virtual-gifts",
  },
  "confetti-fireworks": {
    order: 14,
    title: "Confetti & Fireworks",
    workspace: "confetti-fireworks",
  },
  "final-birthday-message": {
    order: 15,
    title: "One Last Birthday Note",
    workspace: "final-birthday-message",
  },
  "future-chapter": {
    order: 16,
    title: "Something Special Waiting",
    workspace: "future-chapter",
  },
  "will-you-marry-me": {
    order: 17,
    title: "Will You Marry Me?",
    workspace: "will-you-marry-me",
  },
};

function flattenStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") {
    const trimmed = node.trim();
    if (trimmed) out.push(trimmed);
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) flattenStrings(item, out);
    return out;
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === "id" || k === "tone" || k === "isSample" || k === "isSampleContent") {
        continue;
      }
      flattenStrings(v, out);
    }
  }
  return out;
}

function makeSnippet(text: string, queryLower: string): string {
  const idx = text.toLowerCase().indexOf(queryLower);
  if (idx < 0) return text.slice(0, 120);
  const start = Math.max(0, idx - 32);
  const end = Math.min(text.length, idx + queryLower.length + 72);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

export function searchOwnerContent(
  bundle: SearchableBundleInput,
  rawQuery: string,
  options: { statusFilter?: "all" | "published" | "draft"; limit?: number } = {},
): GlobalSearchResult[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  const statusFilter = options.statusFilter ?? "all";
  const limit = options.limit ?? 60;
  const results: GlobalSearchResult[] = [];

  const pushIfMatch = (
    item: Omit<GlobalSearchResult, "snippet"> & { text: string },
  ) => {
    if (results.length >= limit) return;
    if (item.chapterSlug === EXCLUDED_SEARCH_SLUG) return;
    if (statusFilter !== "all" && item.status !== statusFilter) return;
    if (!item.text.toLowerCase().includes(query)) return;
    results.push({
      id: item.id,
      chapterOrder: item.chapterOrder,
      chapterSlug: item.chapterSlug,
      chapterTitle: item.chapterTitle,
      workspace: item.workspace,
      contentType: item.contentType,
      status: item.status,
      title: item.title,
      snippet: makeSnippet(item.text, query),
    });
  };

  // Chapter metadata
  for (const [slug, meta] of Object.entries(CHAPTER_LABELS)) {
    pushIfMatch({
      id: `chapter:${slug}`,
      chapterOrder: meta.order,
      chapterSlug: slug,
      chapterTitle: meta.title,
      workspace: meta.workspace,
      contentType: "Chapter Title",
      status: "published",
      title: meta.title,
      text: `${meta.title} ${slug}`,
    });
  }

  // Chapter 1: Timeline
  for (const ev of bundle.timeline) {
    pushIfMatch({
      id: `timeline:${ev.id}`,
      chapterOrder: 1,
      chapterSlug: "relationship-timeline",
      chapterTitle: "Our Timeline",
      workspace: "timeline",
      contentType: "Timeline Milestone",
      status: ev.isPublished ? "published" : "draft",
      title: ev.title,
      text: `${ev.title} ${ev.eventDate} ${ev.description}`,
    });
  }

  // Chapter 2: Memories
  for (const mem of bundle.memories) {
    pushIfMatch({
      id: `memory:${mem.id}`,
      chapterOrder: 2,
      chapterSlug: "memories-gallery",
      chapterTitle: "Our Photos",
      workspace: "memories",
      contentType: "Memory Photo",
      status: mem.isPublished ? "published" : "draft",
      title: mem.title || mem.caption || "Untitled Memory",
      text: `${mem.title} ${mem.caption} ${mem.description} ${mem.memoryDate}`,
    });
  }

  // Chapter 3: Ten Reasons
  for (const r of bundle.reasons) {
    pushIfMatch({
      id: `reason:${r.id}`,
      chapterOrder: 3,
      chapterSlug: "ten-reasons",
      chapterTitle: "Ten Reasons I Love You",
      workspace: "reasons",
      contentType: `Reason #${r.reasonNumber}`,
      status: r.isPublished ? "published" : "draft",
      title: r.title,
      text: `${r.title} ${r.message}`,
    });
  }

  // Chapter 4: Quiz (Draft & Published)
  if (bundle.quiz) {
    for (const q of bundle.quiz.questions) {
      const opts = q.options.map((o) => o.label).join(" ");
      pushIfMatch({
        id: `quiz-draft:${q.id}`,
        chapterOrder: 4,
        chapterSlug: "story-quiz",
        chapterTitle: "The Story of Us Quiz",
        workspace: "quiz",
        contentType: "Quiz Question",
        status: "draft",
        title: q.prompt,
        text: `${bundle.quiz.title} ${q.prompt} ${opts}`,
      });
    }
  }
  if (bundle.publishedQuiz) {
    for (const q of bundle.publishedQuiz.questions) {
      pushIfMatch({
        id: `quiz-pub:${q.id}`,
        chapterOrder: 4,
        chapterSlug: "story-quiz",
        chapterTitle: "The Story of Us Quiz",
        workspace: "quiz",
        contentType: "Quiz Question",
        status: "published",
        title: q.prompt,
        text: `${bundle.publishedQuiz.title} ${q.prompt}`,
      });
    }
  }

  // Chapters 5-12 & 14 (staticChapters / staticChapterDrafts)
  const scanChapterMap = (
    map: Record<string, unknown> | undefined,
    status: SearchResultStatus,
    prefix: string,
  ) => {
    if (!map) return;
    for (const [slug, payload] of Object.entries(map)) {
      if (slug === EXCLUDED_SEARCH_SLUG) continue;
      const meta = CHAPTER_LABELS[slug];
      if (!meta || !payload) continue;
      const strings = flattenStrings(payload);
      for (let i = 0; i < strings.length; i += 1) {
        if (strings[i].toLowerCase().includes(query)) {
          pushIfMatch({
            id: `${prefix}:${slug}:${i}`,
            chapterOrder: meta.order,
            chapterSlug: slug,
            chapterTitle: meta.title,
            workspace: meta.workspace,
            contentType: "Chapter Content",
            status,
            title: meta.title,
            text: strings[i],
          });
          break;
        }
      }
    }
  };

  scanChapterMap(bundle.staticChapters, "published", "static-pub");
  scanChapterMap(bundle.staticChapterDrafts, "draft", "static-draft");
  scanChapterMap(bundle.plannedChapters, "published", "planned-pub");
  scanChapterMap(bundle.plannedChapterDrafts, "draft", "planned-draft");

  return results;
}
