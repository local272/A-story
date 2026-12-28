export interface ChapterChecklistItem {
  order: number;
  slug: string;
  title: string;
  workspace: string;
  contentComplete: boolean;
  mediaReady: boolean;
  designReady: boolean;
  interactiveReady: boolean;
  mobileReady: boolean;
  accessibilityReady: boolean;
  published: boolean;
  warnings: string[];
  scorePct: number;
}

export interface ReleaseChecklistSummary {
  totalChapters: number;
  fullyReadyCount: number;
  publishedCount: number;
  averageScorePct: number;
  items: ChapterChecklistItem[];
}

export interface ChecklistBundleInput {
  timeline: Array<{
    imagePath: string | null;
    imageUrl: string | null;
    isPublished: boolean;
  }>;
  memories: Array<{
    imagePath: string;
    imageUrl: string | null;
    isPublished: boolean;
  }>;
  reasons: Array<{ isPublished: boolean }>;
  hasPublishedQuiz?: boolean;
  staticChapterDrafts?: Record<string, unknown>;
  staticChapterMeta?: Record<
    string,
    { state?: string; isSampleContent?: boolean; error?: string | null }
  >;
  plannedChapterMeta?: Record<
    string,
    { state?: string; isSampleContent?: boolean }
  >;
}

const INCLUDED: Array<{
  order: number;
  slug: string;
  title: string;
  workspace: string;
  isPlanned?: boolean;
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
  { order: 12, slug: "virtual-gifts", title: "Little Gifts for You", workspace: "virtual-gifts", isPlanned: true },
  { order: 14, slug: "confetti-fireworks", title: "Confetti & Fireworks", workspace: "confetti-fireworks", isPlanned: true },
  { order: 15, slug: "final-birthday-message", title: "One Last Birthday Note", workspace: "final-birthday-message", isPlanned: true },
  { order: 16, slug: "future-chapter", title: "Something Special Waiting", workspace: "future-chapter", isPlanned: true },
  { order: 17, slug: "will-you-marry-me", title: "Will You Marry Me?", workspace: "will-you-marry-me", isPlanned: true },
];

export function buildReleaseChecklist(
  bundle: ChecklistBundleInput,
): ReleaseChecklistSummary {
  const items: ChapterChecklistItem[] = INCLUDED.map((ch) => {
    const warnings: string[] = [];
    let contentComplete = false;
    let mediaReady = true;
    let published = false;

    if (ch.slug === "relationship-timeline") {
      const pub = bundle.timeline.filter((t) => t.isPublished);
      published = pub.length > 0;
      contentComplete = pub.length > 0;
      const broken = pub.filter((t) => t.imagePath && !t.imageUrl);
      mediaReady = broken.length === 0;
      if (!published) warnings.push("Publish at least 1 timeline milestone.");
      if (!mediaReady) warnings.push(`${broken.length} milestone image(s) failed URL signing.`);
    } else if (ch.slug === "memories-gallery") {
      const pub = bundle.memories.filter((m) => m.isPublished);
      published = pub.length > 0;
      contentComplete = pub.length > 0;
      const broken = pub.filter((m) => !m.imageUrl);
      mediaReady = broken.length === 0;
      if (!published) warnings.push("Publish at least 1 memory photo.");
      if (!mediaReady) warnings.push(`${broken.length} memory image(s) failed URL signing.`);
    } else if (ch.slug === "ten-reasons") {
      const pub = bundle.reasons.filter((r) => r.isPublished);
      published = pub.length > 0;
      contentComplete = pub.length === 10;
      if (pub.length < 10) warnings.push(`${pub.length}/10 reasons published.`);
    } else if (ch.slug === "story-quiz") {
      published = Boolean(bundle.hasPublishedQuiz);
      contentComplete = published;
      if (!published) warnings.push("Publish the Quiz draft.");
    } else if (ch.order >= 5 && ch.order <= 14) {
      const meta = bundle.staticChapterMeta?.[ch.slug];
      const draft = bundle.staticChapterDrafts?.[ch.slug] as
        | Record<string, unknown>
        | undefined;
      published = meta?.state === "published" && !meta?.isSampleContent;
      contentComplete = published;
      if (ch.slug === "photo-puzzle" && draft?.photoSrc === "/flowers/flower-07.png") {
        mediaReady = false;
        warnings.push("Replace placeholder Photo Puzzle image.");
      }
      if (!published) warnings.push("Personalize sample copy and publish.");
    } else {
      const meta = bundle.plannedChapterMeta?.[ch.slug];
      published = meta?.state === "published" && !meta?.isSampleContent;
      contentComplete = published;
      if (!published) warnings.push("Personalize planned chapter copy and publish.");
    }

    const designReady = true;
    const interactiveReady = true;
    const mobileReady = true;
    const accessibilityReady = true;

    const checks = [
      contentComplete,
      mediaReady,
      designReady,
      interactiveReady,
      mobileReady,
      accessibilityReady,
      published,
    ];
    const scorePct = Math.round(
      (checks.filter(Boolean).length / checks.length) * 100,
    );

    return {
      order: ch.order,
      slug: ch.slug,
      title: ch.title,
      workspace: ch.workspace,
      contentComplete,
      mediaReady,
      designReady,
      interactiveReady,
      mobileReady,
      accessibilityReady,
      published,
      warnings,
      scorePct,
    };
  });

  const fullyReadyCount = items.filter((i) => i.warnings.length === 0).length;
  const publishedCount = items.filter((i) => i.published).length;
  const averageScorePct = Math.round(
    items.reduce((acc, item) => acc + item.scorePct, 0) / items.length,
  );

  return {
    totalChapters: items.length,
    fullyReadyCount,
    publishedCount,
    averageScorePct,
    items,
  };
}
