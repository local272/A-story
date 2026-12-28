export type ImpactLevel = "low" | "medium" | "high";

export interface ChangeImpactReport {
  targetLabel: string;
  impactLevel: ImpactLevel;
  affectedChapters: string[];
  affectedMediaPaths: string[];
  sharedComponents: string[];
  viewportScope: "desktop-and-mobile" | "desktop-only" | "mobile-only";
  disruptsPublishedContent: boolean;
  affectsProgressionOrNavigation: boolean;
  summary: string;
  warnings: string[];
}

export function analyzeChangeImpact(input: {
  kind: "chapter-content" | "chapter-settings" | "global-design" | "media-replace";
  chapterSlug?: string;
  chapterTitle?: string;
  isVisible?: boolean;
  hasPublishedVersion?: boolean;
  affectedMediaPaths?: string[];
  mediaUsageCount?: number;
}): ChangeImpactReport {
  if (input.kind === "global-design") {
    return {
      targetLabel: "Global Visual Design Tokens",
      impactLevel: "high",
      affectedChapters: [
        "Entrance Gate",
        "Garden Meadow",
        "Chapters 1–12 & 14 (non-overridden tokens)",
      ],
      affectedMediaPaths: [],
      sharedComponents: [
        "src/app/layout.tsx (GlobalDesignScope)",
        "src/components/garden/GardenExperience.tsx",
        "src/components/garden/GardenChapterShell.tsx",
      ],
      viewportScope: "desktop-and-mobile",
      disruptsPublishedContent: false,
      affectsProgressionOrNavigation: false,
      summary:
        "Updates global CSS variables (--cream-50, --rose-500, --design-max-width) and motion/effect attributes across guest pages. Chapters 13, 15, 16, and 17 retain protected shell defaults.",
      warnings: [
        "Global changes apply immediately to all guest routes (/ and /garden).",
        "Chapters with per-chapter overrides keep their chapter-specific background/theme.",
      ],
    };
  }

  if (input.kind === "media-replace") {
    const count = input.mediaUsageCount ?? 0;
    return {
      targetLabel: "Transactional Media Replacement",
      impactLevel: count > 1 ? "high" : "medium",
      affectedChapters:
        count > 0
          ? ["All referencing Timeline, Memory, and Chapter records"]
          : ["No active references"],
      affectedMediaPaths: input.affectedMediaPaths ?? [],
      sharedComponents: [
        "public.replace_media_path (PostgreSQL RPC)",
        "timeline_events, memories, chapter_content, chapter_settings, site_design_settings",
      ],
      viewportScope: "desktop-and-mobile",
      disruptsPublishedContent: count > 0,
      affectsProgressionOrNavigation: false,
      summary:
        count > 0
          ? `Atomically swaps ${count} database reference(s) across draft, published, and archived records while retaining the original Storage file for recovery.`
          : "No active references found; replacement will be a no-op.",
      warnings: [
        "Published guest images update immediately after transaction commit.",
        "Original Storage object is preserved until separately deleted.",
      ],
    };
  }

  if (input.kind === "chapter-settings") {
    const hidden = input.isVisible === false;
    return {
      targetLabel: `Chapter Settings: ${input.chapterTitle ?? input.chapterSlug ?? "Chapter"}`,
      impactLevel: hidden ? "high" : "medium",
      affectedChapters: [input.chapterTitle ?? input.chapterSlug ?? "Selected chapter"],
      affectedMediaPaths: [],
      sharedComponents: [
        "src/lib/garden/data.ts (getGardenManifest)",
        "src/components/garden/GardenChapterShell.tsx",
      ],
      viewportScope: "desktop-and-mobile",
      disruptsPublishedContent: hidden,
      affectsProgressionOrNavigation: hidden,
      summary: hidden
        ? "Hiding a chapter removes its landmark from the guest Garden manifest and can interrupt sequential Path A flow if it is a ready chapter."
        : "Updates display title, subtitle, or chapter-specific visual tokens only for this chapter.",
      warnings: hidden
        ? ["Verify sequential Path A progression before hiding a guest-facing chapter."]
        : ["Per-chapter design tokens are isolated to this chapter and do not bleed into others."],
    };
  }

  // chapter-content
  return {
    targetLabel: `Chapter Content: ${input.chapterTitle ?? input.chapterSlug ?? "Chapter"}`,
    impactLevel: input.hasPublishedVersion ? "medium" : "low",
    affectedChapters: [input.chapterTitle ?? input.chapterSlug ?? "Selected chapter"],
    affectedMediaPaths: input.affectedMediaPaths ?? [],
    sharedComponents: ["src/components/garden/GardenChapterShell.tsx"],
    viewportScope: "desktop-and-mobile",
    disruptsPublishedContent: Boolean(input.hasPublishedVersion),
    affectsProgressionOrNavigation: false,
    summary: input.hasPublishedVersion
      ? "Publishing replaces the currently live guest version (which is archived automatically for one-click restore)."
      : "Publishing promotes this chapter from draft/sample to live guest content.",
    warnings: [
      "Draft saves never alter the live guest experience until explicitly published.",
    ],
  };
}
