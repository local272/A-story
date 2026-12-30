import type {
  ChapterContentStatus,
  ChapterDestinationSlug,
  ChapterGroupName,
} from "@/lib/garden/types";
import type { StoryContentBundle } from "@/lib/story/types";
import { PHOTO_PUZZLE_CONTENT } from "@/lib/adventures/photo-puzzle-data";
import { isPlaceholderImageSrc } from "@/lib/owner/chapter-schemas";

export type ChapterEditability = "full" | "editor-migration-pending" | "planned";

export type ChapterContentSource =
  | "supabase"
  | "static-file"
  | "placeholder";

export type CmsEditorWorkspace =
  | "timeline"
  | "memories"
  | "reasons"
  | "quiz"
  | ChapterDestinationSlug;

export type ReadinessLevel = "ready" | "attention" | "sample" | "planned";

export interface ChapterReadinessReport {
  level: ReadinessLevel;
  label: string;
  summary: string;
  blockers: string[];
  contentConfigured: boolean;
  contentPublished: boolean;
  guestAccessible: boolean;
  isSampleContent: boolean;
  hasPlaceholderImage: boolean;
  readyForLaunch: boolean;
}

export interface OwnerChapterDefinition {
  slug: ChapterDestinationSlug;
  order: number;
  group: ChapterGroupName;
  title: string;
  subtitle: string;
  contentStatus: ChapterContentStatus;
  contentSource: ChapterContentSource;
  sourceLocation: string;
  editability: ChapterEditability;
  editorWorkspace: CmsEditorWorkspace | null;
  requiresMigrationForCms: boolean;
  editableFields: string[];
  mediaDependencies: string;
  validationSummary: string;
  supportsPreview: boolean;
  specialAccessNote?: string;
}

export interface OwnerActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  area: string;
  detail: string;
}

export const OWNER_CHAPTER_REGISTRY: readonly OwnerChapterDefinition[] = [
  {
    slug: "relationship-timeline",
    order: 1,
    group: "Our Story",
    title: "Our Timeline",
    subtitle: "Milestones & turning points",
    contentStatus: "ready",
    contentSource: "supabase",
    sourceLocation: "public.timeline_events",
    editability: "full",
    editorWorkspace: "timeline",
    requiresMigrationForCms: false,
    editableFields: [
      "title",
      "eventDate",
      "description",
      "imagePath",
      "sortOrder",
      "isPublished",
    ],
    mediaDependencies: "Optional photograph per milestone (story-media/timeline)",
    validationSummary:
      "Title and date required per milestone; at least 1 published milestone required.",
    supportsPreview: true,
  },
  {
    slug: "memories-gallery",
    order: 2,
    group: "Our Story",
    title: "Our Photos",
    subtitle: "The photos we keep coming back to",
    contentStatus: "ready",
    contentSource: "supabase",
    sourceLocation: "public.memories",
    editability: "full",
    editorWorkspace: "memories",
    requiresMigrationForCms: false,
    editableFields: [
      "title",
      "caption",
      "description",
      "memoryDate",
      "imagePath",
      "sortOrder",
      "isPublished",
    ],
    mediaDependencies: "Required photograph per memory (story-media/memories)",
    validationSummary:
      "Photograph required per memory; shared storage paths protected on deletion.",
    supportsPreview: true,
  },
  {
    slug: "ten-reasons",
    order: 3,
    group: "Our Story",
    title: "Ten Reasons I Love You",
    subtitle: "Ten things I love about you",
    contentStatus: "ready",
    contentSource: "supabase",
    sourceLocation: "public.love_reasons",
    editability: "full",
    editorWorkspace: "reasons",
    requiresMigrationForCms: false,
    editableFields: ["reasonNumber (1-10)", "title", "message", "isPublished"],
    mediaDependencies: "None (uses static botanical petal icons)",
    validationSummary:
      "10 numbered slots (1–10); title and message required per slot.",
    supportsPreview: true,
  },
  {
    slug: "story-quiz",
    order: 4,
    group: "Just for Fun",
    title: "The Story of Us Quiz",
    subtitle: "Inside jokes and little memories",
    contentStatus: "preview",
    contentSource: "supabase",
    sourceLocation: "public.quiz_content, quiz_questions, quiz_options",
    editability: "full",
    editorWorkspace: "quiz",
    requiresMigrationForCms: false,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "closingLine",
      "questions (prompt, 4 options, 1 correct answer, order)",
    ],
    mediaDependencies: "None",
    validationSummary:
      "Exactly 6 questions on initial publish; 1–10 questions thereafter; 4 options and 1 correct answer per question.",
    supportsPreview: true,
    specialAccessNote:
      "Still marked 'preview' in src/lib/garden/data.ts so guests cannot unlock Chapter 4 until manifest gating is explicitly promoted.",
  },
  {
    slug: "treasure-hunt",
    order: 5,
    group: "Just for Fun",
    title: "Garden Treasure Hunt",
    subtitle: "Five clues hidden around the garden",
    contentStatus: "preview",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/treasure-hunt-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "treasure-hunt",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "invitation",
      "clues (5: label, riddle, hint, answers, illustration)",
      "treasureEyebrow",
      "treasureTitle",
      "treasureLine",
    ],
    mediaDependencies: "None",
    validationSummary:
      "Dedicated editor built; draft/publish persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "photo-puzzle",
    order: 6,
    group: "Just for Fun",
    title: "Our Photo Puzzle",
    subtitle: "Put a favorite photo back together",
    contentStatus: "ready",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/photo-puzzle-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "photo-puzzle",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "instruction",
      "photoSrc",
      "photoAlt",
      "completedTitle",
      "completedLine",
    ],
    mediaDependencies:
      "1 puzzle photograph (currently placeholder /flowers/flower-07.png)",
    validationSummary:
      "Dedicated editor built; replace placeholder image before birthday launch. Persistence requires chapter_content migration.",
    supportsPreview: true,
  },
  {
    slug: "scratch-cards",
    order: 7,
    group: "Just for Fun",
    title: "Scratch Cards",
    subtitle: "Sweet promises & treats",
    contentStatus: "ready",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/scratch-cards-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "scratch-cards",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "instruction",
      "cards (3–10 messages)",
      "completedTitle",
      "completedLine",
    ],
    mediaDependencies: "None",
    validationSummary:
      "Dedicated editor built; currently contains sample promises. Persistence requires chapter_content migration.",
    supportsPreview: true,
  },
  {
    slug: "wheel-of-wishes",
    order: 8,
    group: "Just for Fun",
    title: "Surprise Wheel",
    subtitle: "A little spin for something sweet",
    contentStatus: "preview",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/surprise-wheel-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "wheel-of-wishes",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "segments (4–12: label, title, note)",
      "completedTitle",
      "completedLine",
    ],
    mediaDependencies: "None",
    validationSummary:
      "Dedicated editor built; persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "our-constellation",
    order: 9,
    group: "Just for Fun",
    title: "Our Constellation",
    subtitle: "Connect the stars to reveal a message",
    contentStatus: "preview",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/constellation-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "our-constellation",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "instruction",
      "stars (12: label, message)",
      "completedEyebrow",
      "completedTitle",
      "completedLine",
    ],
    mediaDependencies: "None",
    validationSummary:
      "Dedicated editor built; persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "personal-letter",
    order: 10,
    group: "Love & Surprises",
    title: "Love Puzzle",
    subtitle: "A heart, in nine small pieces",
    contentStatus: "preview",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/love-puzzle-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "personal-letter",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "instruction",
      "completedEyebrow",
      "completedTitle",
      "completedLine",
    ],
    mediaDependencies: "None (SVG heart puzzle)",
    validationSummary:
      "Dedicated editor built; persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "open-when-letters",
    order: 11,
    group: "Love & Surprises",
    title: "Letters for You",
    subtitle: "Little letters for the days you need them",
    contentStatus: "preview",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/open-when-letters-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "open-when-letters",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "invitation",
      "envelopes (1–10: theme, heading, body)",
    ],
    mediaDependencies: "None",
    validationSummary:
      "Dedicated editor built; persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "virtual-gifts",
    order: 12,
    group: "Love & Surprises",
    title: "Little Gifts for You",
    subtitle: "Wrapped surprises for you",
    contentStatus: "planned",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/planned-chapters-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "virtual-gifts",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "instruction",
      "completedTitle",
      "completedLine",
      "gifts (ribbonLabel, title, message, tone)",
    ],
    mediaDependencies: "None (interactive gift boxes)",
    validationSummary:
      "Dedicated editor built (1–6 gifts); persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "birthday-cake",
    order: 13,
    group: "Birthday Celebration",
    title: "Birthday Cake & Candles",
    subtitle: "Make a wish & blow them out",
    contentStatus: "ready",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/birthday-cake-data.ts",
    editability: "full",
    editorWorkspace: "birthday-cake",
    requiresMigrationForCms: false,
    editableFields: [
      "journeyPhotos",
      "eyebrow",
      "title",
      "subtitle",
      "intro",
      "wishPrompt",
      "wishPlaceholder",
      "blowHint",
      "candleEyebrow",
      "candleLine",
      "celebrationTitle",
      "celebrationSubtitle",
      "celebrationLine",
      "finaleEyebrow",
      "finaleTitle",
      "finaleLine",
      "finaleSignature",
      "lovedOneName",
    ],
    mediaDependencies: "None (interactive SVG cake & candles)",
    validationSummary:
      "Dedicated editor built; currently contains sample copy. Persistence requires chapter_content migration approval.",
    supportsPreview: true,
    specialAccessNote:
      "Supports Two-Path Entrance special bypass (excluded from sequential progression).",
  },
  {
    slug: "confetti-fireworks",
    order: 14,
    group: "Birthday Celebration",
    title: "Confetti & Fireworks",
    subtitle: "A little confetti for your birthday",
    contentStatus: "planned",
    contentSource: "static-file",
    sourceLocation: "src/lib/adventures/planned-chapters-data.ts",
    editability: "editor-migration-pending",
    editorWorkspace: "confetti-fireworks",
    requiresMigrationForCms: true,
    editableFields: [
      "eyebrow",
      "title",
      "intro",
      "launchLabel",
      "skyHint",
      "celebrationTitle",
      "celebrationLine",
    ],
    mediaDependencies: "None (interactive celebration sky)",
    validationSummary:
      "Dedicated editor built; persistence requires chapter_content migration approval.",
    supportsPreview: true,
  },
  {
    slug: "final-birthday-message",
    order: 15,
    group: "Birthday Celebration",
    title: "One Last Birthday Note",
    subtitle: "A birthday note to end the night",
    contentStatus: "planned",
    contentSource: "supabase",
    sourceLocation: "public.site_design_settings (plannedChapters)",
    editability: "full",
    editorWorkspace: "final-birthday-message",
    requiresMigrationForCms: false,
    editableFields: [
      "eyebrow",
      "title",
      "sealedPrompt",
      "openLabel",
      "salutation",
      "paragraphs",
      "closingSignature",
      "replayLabel",
    ],
    mediaDependencies: "None (canvas floral illustration)",
    validationSummary: "Sealed note fields + 1 to 8 paragraphs required; sample copy blocked from publishing.",
    supportsPreview: true,
  },
  {
    slug: "future-chapter",
    order: 16,
    group: "Birthday Celebration",
    title: "Something Special Waiting",
    subtitle: "Saved for a chapter yet to come",
    contentStatus: "planned",
    contentSource: "supabase",
    sourceLocation: "public.site_design_settings (plannedChapters)",
    editability: "full",
    editorWorkspace: "future-chapter",
    requiresMigrationForCms: false,
    editableFields: ["eyebrow", "title", "description", "badgeLabel"],
    mediaDependencies: "None",
    validationSummary: "Eyebrow, title, description, and badge label required.",
    supportsPreview: true,
  },
  {
    slug: "will-you-marry-me",
    order: 17,
    group: "Birthday Celebration",
    title: "Will You Marry Me?",
    subtitle: "One last question under the stars",
    contentStatus: "planned",
    contentSource: "supabase",
    sourceLocation: "public.site_design_settings (plannedChapters)",
    editability: "full",
    editorWorkspace: "will-you-marry-me",
    requiresMigrationForCms: false,
    editableFields: [
      "eyebrow",
      "question",
      "intro",
      "yesLabel",
      "noLabel",
      "noWhisper",
      "acceptedEyebrow",
      "acceptedTitle",
      "acceptedLine",
      "replayLabel",
    ],
    mediaDependencies: "None",
    validationSummary: "All prompt and celebration fields required; sample copy blocked from publishing.",
    supportsPreview: true,
  },
] as const;

export function getChapterDefinition(
  slug: ChapterDestinationSlug,
): OwnerChapterDefinition | undefined {
  return OWNER_CHAPTER_REGISTRY.find((chapter) => chapter.slug === slug);
}

export function evaluateChapterReadiness(
  chapter: OwnerChapterDefinition,
  content: StoryContentBundle,
  options: { hasPublishedQuiz?: boolean } = {},
): ChapterReadinessReport {
  const manifestGuestAccessible = chapter.contentStatus === "ready";

  if (chapter.contentStatus === "planned") {
    const plannedSlug =
      chapter.slug === "final-birthday-message" ||
      chapter.slug === "future-chapter" ||
      chapter.slug === "will-you-marry-me"
        ? chapter.slug
        : null;
    if (plannedSlug) {
      const meta = content.plannedChapterMeta?.[plannedSlug];
      const hasPublished = meta?.state === "published" && !meta.isSampleContent;
      return {
        level: hasPublished ? "attention" : "sample",
        label: hasPublished ? "Published (Planned Slot)" : "Sample (Planned Slot)",
        summary: hasPublished
          ? `Published v${meta?.publishedVersion ?? 1} saved; chapter remains planned in Garden manifest.`
          : "Editable in Owner Studio; personalize and publish when ready.",
        blockers: hasPublished
          ? ["Chapter remains marked planned in Garden manifest."]
          : ["Using sample copy; personalize and publish in Owner Studio."],
        contentConfigured: true,
        contentPublished: hasPublished,
        guestAccessible: false,
        isSampleContent: meta?.isSampleContent ?? true,
        hasPlaceholderImage: false,
        readyForLaunch: false,
      };
    }

    return {
      level: "planned",
      label: "Planned",
      summary: "Awaiting chapter implementation and approved content schema.",
      blockers: ["Chapter experience and content schema not yet built."],
      contentConfigured: false,
      contentPublished: false,
      guestAccessible: false,
      isSampleContent: true,
      hasPlaceholderImage: false,
      readyForLaunch: false,
    };
  }

  switch (chapter.slug) {
    case "relationship-timeline": {
      const published = content.timeline.filter((item) => item.isPublished).length;
      const missingUrls = content.timeline.filter(
        (item) => item.isPublished && item.imagePath && !item.imageUrl,
      ).length;
      const blockers: string[] = [];
      if (published === 0) {
        blockers.push("Publish at least one timeline milestone for guests.");
      }
      if (missingUrls > 0) {
        blockers.push(`${missingUrls} published milestone image(s) failed URL signing.`);
      }
      const readyForLaunch = blockers.length === 0 && manifestGuestAccessible;
      return {
        level: readyForLaunch ? "ready" : "attention",
        label:
          published === 0
            ? "Needs Published Items"
            : missingUrls > 0
              ? "Image Error"
              : "Ready",
        summary: `${published} published ${published === 1 ? "milestone" : "milestones"} (${content.timeline.length} total).`,
        blockers,
        contentConfigured: content.timeline.length > 0,
        contentPublished: published > 0,
        guestAccessible: manifestGuestAccessible && published > 0,
        isSampleContent: false,
        hasPlaceholderImage: false,
        readyForLaunch,
      };
    }

    case "memories-gallery": {
      const published = content.memories.filter((item) => item.isPublished).length;
      const missingUrls = content.memories.filter(
        (item) => item.isPublished && !item.imageUrl,
      ).length;
      const blockers: string[] = [];
      if (published === 0) {
        blockers.push("Publish at least one memory photograph for guests.");
      }
      if (missingUrls > 0) {
        blockers.push(`${missingUrls} published memory photo(s) failed URL signing.`);
      }
      const readyForLaunch = blockers.length === 0 && manifestGuestAccessible;
      return {
        level: readyForLaunch ? "ready" : "attention",
        label:
          published === 0
            ? "Needs Published Items"
            : missingUrls > 0
              ? "Image Error"
              : "Ready",
        summary: `${published} published, ${content.memories.length - published} draft.`,
        blockers,
        contentConfigured: content.memories.length > 0,
        contentPublished: published > 0,
        guestAccessible: manifestGuestAccessible && published > 0,
        isSampleContent: false,
        hasPlaceholderImage: false,
        readyForLaunch,
      };
    }

    case "ten-reasons": {
      const published = content.reasons.filter((item) => item.isPublished).length;
      const ready = published >= 10 && manifestGuestAccessible;
      return {
        level: ready ? "ready" : "attention",
        label: ready ? "Ready" : `${published}/10 Published`,
        summary: ready
          ? "All 10 love reasons published."
          : `${10 - published} reason slot(s) still unpublished.`,
        blockers: ready
          ? []
          : [`Publish all 10 love reasons (${published}/10 published).`],
        contentConfigured: content.reasons.length > 0,
        contentPublished: published >= 10,
        guestAccessible: manifestGuestAccessible && published > 0,
        isSampleContent: false,
        hasPlaceholderImage: false,
        readyForLaunch: ready,
      };
    }

    case "story-quiz": {
      if (content.quizError) {
        return {
          level: "attention",
          label: "Load Error",
          summary: "Could not load quiz draft from database.",
          blockers: [content.quizError],
          contentConfigured: false,
          contentPublished: Boolean(options.hasPublishedQuiz),
          guestAccessible: false,
          isSampleContent: true,
          hasPlaceholderImage: false,
          readyForLaunch: false,
        };
      }

      if (!options.hasPublishedQuiz) {
        return {
          level: "sample",
          label: "Draft / Sample",
          summary:
            "No published quiz yet. Sample content is kept owner-only and never exposed as launch-ready.",
          blockers: [
            "Publish a personalized 6-question quiz in the Chapter 4 Quiz editor.",
            "Chapter 4 is currently marked 'preview' in the Garden manifest.",
          ],
          contentConfigured: Boolean(content.quiz),
          contentPublished: false,
          guestAccessible: false,
          isSampleContent: true,
          hasPlaceholderImage: false,
          readyForLaunch: false,
        };
      }

      if (!manifestGuestAccessible) {
        return {
          level: "attention",
          label: "Published — Guest Locked",
          summary:
            "Published quiz exists in Supabase, but Chapter 4 is still marked 'preview' in src/lib/garden/data.ts so guests cannot unlock it.",
          blockers: [
            "Promote Chapter 4 manifest status from 'preview' to 'ready' after sequential progression verification.",
          ],
          contentConfigured: true,
          contentPublished: true,
          guestAccessible: false,
          isSampleContent: false,
          hasPlaceholderImage: false,
          readyForLaunch: false,
        };
      }

      return {
        level: "ready",
        label: "Ready",
        summary: "Published quiz is active and guest-accessible.",
        blockers: [],
        contentConfigured: true,
        contentPublished: true,
        guestAccessible: true,
        isSampleContent: false,
        hasPlaceholderImage: false,
        readyForLaunch: true,
      };
    }

    default: {
      const staticMeta =
        chapter.slug in (content.staticChapterMeta ?? {})
          ? content.staticChapterMeta?.[
              chapter.slug as keyof typeof content.staticChapterMeta
            ]
          : undefined;
      const hasPublishedCms =
        staticMeta?.state === "published" && !staticMeta.isSampleContent;

      const resolvedPhotoSrc =
        chapter.slug === "photo-puzzle"
          ? (content.staticChapters?.["photo-puzzle"]?.photoSrc ??
            PHOTO_PUZZLE_CONTENT.photoSrc)
          : null;
      const hasPlaceholderImage =
        chapter.slug === "photo-puzzle" &&
        isPlaceholderImageSrc(resolvedPhotoSrc);

      const blockers: string[] = [];
      if (!hasPublishedCms) {
        blockers.push(
          `Uses static sample content (${chapter.sourceLocation}); personalize and publish before birthday launch.`,
        );
      }
      if (hasPlaceholderImage) {
        blockers.push(
          `Uses placeholder image (${resolvedPhotoSrc}). Replace with a real photo.`,
        );
      }
      if (!manifestGuestAccessible) {
        blockers.push("Currently owner-only preview in the Garden manifest.");
      }
      if (staticMeta?.state === "migration-pending") {
        blockers.push(
          "Persistent CMS saving requires applying migration 20261222100000_chapter_content_versions.sql.",
        );
      } else if (staticMeta?.state === "error" && staticMeta.error) {
        blockers.push(`Database error: ${staticMeta.error}`);
      } else if (staticMeta?.state === "invalid" && staticMeta.error) {
        blockers.push(`Published content invalid: ${staticMeta.error}`);
      }

      const readyForLaunch =
        hasPublishedCms &&
        manifestGuestAccessible &&
        !hasPlaceholderImage &&
        blockers.length === 0;

      return {
        level: readyForLaunch
          ? "ready"
          : hasPlaceholderImage || staticMeta?.state === "error" || staticMeta?.state === "invalid"
            ? "attention"
            : hasPublishedCms
              ? "attention"
              : "sample",
        label: readyForLaunch
          ? "Ready"
          : hasPublishedCms && !manifestGuestAccessible
            ? "Published — Preview Only"
            : hasPlaceholderImage
              ? "Placeholder Image & Sample"
              : manifestGuestAccessible
                ? "Sample Content (Guest Open)"
                : "Sample (Preview Only)",
        summary: readyForLaunch
          ? `Published CMS v${staticMeta?.version ?? 1} is active for guests.`
          : hasPublishedCms
            ? `Published CMS v${staticMeta?.version ?? 1} exists, but chapter is not yet guest-open.`
            : manifestGuestAccessible
              ? `Guest-accessible, but still using sample static data (${chapter.sourceLocation}).`
              : `Owner-only preview using sample static data (${chapter.sourceLocation}).`,
        blockers,
        contentConfigured: true,
        contentPublished: hasPublishedCms,
        guestAccessible: manifestGuestAccessible,
        isSampleContent: !hasPublishedCms,
        hasPlaceholderImage,
        readyForLaunch,
      };
    }
  }
}
