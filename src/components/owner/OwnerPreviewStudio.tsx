"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MotionConfig } from "framer-motion";
import { Eye, Monitor, RotateCcw, Smartphone, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { GardenChapterNode } from "@/components/garden/GardenChapterNode";
import { Chapter13WorldHost } from "@/components/story/ch13-world/Chapter13WorldHost";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";
import { Chapter16Placeholder } from "@/components/story/Chapter16Placeholder";
import { ConfettiFireworksExperience } from "@/components/story/ConfettiFireworksExperience";
import { FinalBirthdayMessageExperience } from "@/components/story/FinalBirthdayMessageExperience";
import { ProposalExperience } from "@/components/story/ProposalExperience";
import { VirtualGiftsExperience } from "@/components/story/VirtualGiftsExperience";
import { LovePuzzleExperience } from "@/components/story/LovePuzzleExperience";
import { LoveQuizExperience } from "@/components/story/LoveQuizExperience";
import { MemoriesGalleryExperience } from "@/components/story/MemoriesGalleryExperience";
import { OpenWhenLettersExperience } from "@/components/story/OpenWhenLettersExperience";
import { OurConstellationExperience } from "@/components/story/OurConstellationExperience";
import { PhotoPuzzleExperience } from "@/components/story/PhotoPuzzleExperience";
import { RelationshipTimelineExperience } from "@/components/story/RelationshipTimelineExperience";
import { ScratchCardsExperience } from "@/components/story/ScratchCardsExperience";
import { SurpriseWheelExperience } from "@/components/story/SurpriseWheelExperience";
import { TenReasonsExperience } from "@/components/story/TenReasonsExperience";
import { TreasureHuntExperience } from "@/components/story/TreasureHuntExperience";
import { BIRTHDAY_CAKE_CONTENT } from "@/lib/adventures/birthday-cake-data";
import { OUR_CONSTELLATION_CONTENT } from "@/lib/adventures/constellation-data";
import { LOVE_PUZZLE_CONTENT } from "@/lib/adventures/love-puzzle-data";
import { OPEN_WHEN_LETTERS_CONTENT } from "@/lib/adventures/open-when-letters-data";
import { PHOTO_PUZZLE_CONTENT } from "@/lib/adventures/photo-puzzle-data";
import { LOVE_QUIZ_CONTENT } from "@/lib/adventures/quiz-data";
import { SCRATCH_CARDS_CONTENT } from "@/lib/adventures/scratch-cards-data";
import { SURPRISE_WHEEL_CONTENT } from "@/lib/adventures/surprise-wheel-data";
import { TREASURE_HUNT_CONTENT } from "@/lib/adventures/treasure-hunt-data";
import {
  getUnlockedGuestChapters,
  type GuestProgressionState,
} from "@/lib/garden/progression";
import type {
  ChapterDestinationSlug,
  GardenChapterNode as GardenChapterNodeData,
  GardenManifest,
} from "@/lib/garden/types";
import { OWNER_CHAPTER_REGISTRY } from "@/lib/owner/chapter-registry";
import type { StoryContentBundle } from "@/lib/story/types";

type PreviewViewport = "desktop" | "mobile-390" | "mobile-360";
type PreviewTarget = ChapterDestinationSlug | "garden-progression";

interface OwnerPreviewStudioProps {
  storyContent: StoryContentBundle;
  initialTarget?: ChapterDestinationSlug | null;
}

const PREVIEWABLE_CHAPTERS = OWNER_CHAPTER_REGISTRY.filter(
  (c) => c.supportsPreview,
);

const VIEWPORT_SPECS: Record<
  PreviewViewport,
  { label: string; width: string; height: number | null; numericWidth: number | null }
> = {
  desktop: { label: "Desktop", width: "100%", height: null, numericWidth: null },
  "mobile-390": {
    label: "390 × 844",
    width: "390px",
    height: 844,
    numericWidth: 390,
  },
  "mobile-360": {
    label: "360 × 800",
    width: "360px",
    height: 800,
    numericWidth: 360,
  },
};

function buildSimulatedNode(
  chapter: (typeof OWNER_CHAPTER_REGISTRY)[number],
): GardenChapterNodeData {
  return {
    slug: chapter.slug,
    order: chapter.order,
    contentStatus: chapter.contentStatus,
    group: chapter.group,
    title: chapter.title,
    subtitle: chapter.subtitle,
    flowerSrc: `/flowers/flower-${String(((chapter.order - 1) % 10) + 1).padStart(2, "0")}.png`,
    desktopPos: { xPct: 50, yPct: 50 },
    mobileAlign: "center",
    placeholderNote: "",
  };
}

/**
 * Real viewport preview frame using a same-origin iframe so CSS media queries,
 * viewport units, and `innerWidth` truly reflect 390×844 / 360×800 while
 * keeping live React state synchronized via createPortal.
 */
function ResponsivePreviewFrame({
  viewport,
  reducedMotion,
  children,
}: {
  viewport: PreviewViewport;
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const spec = VIEWPORT_SPECS[viewport];

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const setupIframe = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;

      doc.open();
      doc.write(
        `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body class="bg-cream-50 text-ink-900 antialiased" style="margin:0;padding:0;"></body></html>`,
      );
      doc.close();

      // Copy loaded stylesheets and inline styles from the host document
      const styleNodes = document.querySelectorAll(
        'link[rel="stylesheet"], style',
      );
      styleNodes.forEach((node) => {
        doc.head.appendChild(node.cloneNode(true));
      });

      const root = doc.createElement("div");
      root.id = "owner-preview-portal-root";
      if (reducedMotion) {
        const rmStyle = doc.createElement("style");
        rmStyle.textContent =
          "*, *::before, *::after { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }";
        doc.head.appendChild(rmStyle);
      }
      doc.body.appendChild(root);
      setMountNode(root);
    };

    setupIframe();
  }, [reducedMotion, viewport]);

  if (viewport === "desktop") {
    return (
      <div className="w-full max-w-full overflow-x-auto rounded-3xl border border-rose-400/15 bg-cream-50/70 p-4 sm:p-6">
        <div className="mb-3 flex items-center gap-1.5 text-[11px] font-medium text-rose-500">
          <Sparkles className="h-3.5 w-3.5" />
          Live Desktop Viewport
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <p className="max-w-full text-center text-[11px] font-medium text-rose-500">
        Real iframe viewport: {spec.label} (media queries evaluate at{" "}
        {spec.numericWidth}px — scroll horizontally if narrower than host)
      </p>
      <div className="w-full overflow-x-auto pb-2">
        <div
          className="mx-auto overflow-hidden rounded-[2rem] border-4 border-rose-400/30 bg-cream-50 shadow-lg"
          style={{ width: spec.width, minWidth: spec.width }}
        >
          <iframe
            ref={iframeRef}
            title={`Responsive preview ${spec.label}`}
            width={spec.numericWidth ?? 390}
            height={spec.height ?? 844}
            className="block border-0 bg-cream-50"
            style={{
              width: spec.width,
              minWidth: spec.width,
              height: `${spec.height ?? 844}px`,
            }}
          />
          {mountNode ? createPortal(children, mountNode) : null}
        </div>
      </div>
    </div>
  );
}

export function OwnerPreviewStudio({
  storyContent,
  initialTarget,
}: OwnerPreviewStudioProps) {
  const [target, setTarget] = useState<PreviewTarget>(
    initialTarget ?? "relationship-timeline",
  );
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [includeDrafts, setIncludeDrafts] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Strictly isolated in-memory progression simulator — never touches localStorage.
  const [simCompletedCount, setSimCompletedCount] = useState<number>(1);
  const [simCh13Skip, setSimCh13Skip] = useState<boolean>(false);

  const previewTimeline = useMemo(
    () =>
      includeDrafts
        ? storyContent.timeline
        : storyContent.timeline.filter((item) => item.isPublished),
    [includeDrafts, storyContent.timeline],
  );
  const previewMemories = useMemo(
    () =>
      includeDrafts
        ? storyContent.memories
        : storyContent.memories.filter((item) => item.isPublished),
    [includeDrafts, storyContent.memories],
  );
  const previewReasons = useMemo(
    () =>
      includeDrafts
        ? storyContent.reasons
        : storyContent.reasons.filter((item) => item.isPublished),
    [includeDrafts, storyContent.reasons],
  );

  const renderChapterPreview = () => {
    switch (target) {
      case "garden-progression": {
        const readySequential = OWNER_CHAPTER_REGISTRY.filter(
          (c) => c.contentStatus === "ready" && c.slug !== "birthday-cake",
        );
        const completedSlugs = readySequential
          .slice(0, simCompletedCount)
          .map((c) => c.slug);
        const completedSet = new Set(completedSlugs);

        // Reuse the real Garden unlock logic instead of duplicating it.
        const simManifest: GardenManifest = {
          greetingEyebrow: "",
          title: "Simulated Garden",
          subtitle: "",
          groupMarkers: [],
          hiddenDiscoveries: [],
          chapters: OWNER_CHAPTER_REGISTRY.map(buildSimulatedNode),
        };
        const simState: GuestProgressionState = {
          completedChapterSlugs: completedSlugs,
          chapter13SpecialSkip: simCh13Skip,
          viewedReasonNumbers: [],
        };
        const unlockedSet = getUnlockedGuestChapters(simManifest, simState);
        const nextSequential = readySequential[simCompletedCount]?.slug ?? null;

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-rose-400/20 bg-cream-50/90 p-4 text-xs">
              <label className="flex items-center gap-2 font-medium text-ink-900">
                Completed sequential chapters:
                <input
                  type="range"
                  min={0}
                  max={readySequential.length}
                  value={simCompletedCount}
                  onChange={(e) => setSimCompletedCount(Number(e.target.value))}
                  className="accent-rose-500"
                />
                <span className="font-semibold text-rose-600">
                  {simCompletedCount}/{readySequential.length}
                </span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink-900">
                <input
                  type="checkbox"
                  checked={simCh13Skip}
                  onChange={(e) => setSimCh13Skip(e.target.checked)}
                  className="h-4 w-4 accent-rose-500"
                />
                Simulate Chapter 13 Special Access
              </label>

              <button
                type="button"
                onClick={() => {
                  setSimCompletedCount(0);
                  setSimCh13Skip(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-blush-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Isolated Test Session
              </button>
            </div>

            <div className="relative space-y-4">
              {OWNER_CHAPTER_REGISTRY.map((chapter) => {
                const isCh13 = chapter.slug === "birthday-cake";
                const isCompleted = completedSet.has(chapter.slug);
                const isCurrent = !isCh13 && nextSequential === chapter.slug;
                const isUnlocked = unlockedSet.has(chapter.slug);

                const alignClass =
                  chapter.order % 2 === 1
                    ? "sm:mr-auto sm:ml-4"
                    : "sm:ml-auto sm:mr-4";

                return (
                  <div
                    key={chapter.slug}
                    className={`flex max-w-sm flex-col items-center justify-center rounded-3xl border border-rose-400/15 bg-cream-50/85 p-4 shadow-sm ${alignClass}`}
                  >
                    <GardenChapterNode
                      chapter={buildSimulatedNode(chapter)}
                      onSelect={() => {}}
                      locked={!isUnlocked}
                      completed={isUnlocked && isCompleted}
                      isCurrent={isUnlocked && isCurrent}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        );
      }
      case "relationship-timeline":
        return <RelationshipTimelineExperience items={previewTimeline} />;
      case "memories-gallery":
        return <MemoriesGalleryExperience items={previewMemories} />;
      case "ten-reasons":
        return <TenReasonsExperience items={previewReasons} />;
      case "story-quiz": {
        const activeQuiz = includeDrafts
          ? (storyContent.quiz ?? storyContent.publishedQuiz ?? LOVE_QUIZ_CONTENT)
          : storyContent.publishedQuiz;

        return (
          <div className="space-y-2">
            <p className="rounded-xl bg-blush-100/80 px-3 py-1.5 text-[11px] font-medium text-rose-600">
              {includeDrafts
                ? storyContent.quiz
                  ? "Showing Owner Quiz draft from Supabase."
                  : "No draft found; showing static sample quiz fallback."
                : storyContent.publishedQuiz
                  ? "Showing published Quiz version (guest-equivalent view)."
                  : "No published quiz exists yet. Guests would not receive a live quiz."}
            </p>
            {activeQuiz ? (
              <LoveQuizExperience content={activeQuiz} />
            ) : (
              <p className="rounded-2xl border border-rose-400/20 bg-white/80 p-6 text-center text-xs text-ink-600">
                No published quiz version is available. Publish a 6-question quiz
                to preview guest output.
              </p>
            )}
          </div>
        );
      }
      case "treasure-hunt":
        return (
          <TreasureHuntExperience
            content={
              includeDrafts
                ? (storyContent.staticChapterDrafts?.["treasure-hunt"] ??
                  storyContent.staticChapters?.["treasure-hunt"] ??
                  TREASURE_HUNT_CONTENT)
                : (storyContent.staticChapters?.["treasure-hunt"] ??
                  TREASURE_HUNT_CONTENT)
            }
          />
        );
      case "photo-puzzle":
        return (
          <PhotoPuzzleExperience
            content={
              includeDrafts
                ? (storyContent.staticChapterDrafts?.["photo-puzzle"] ??
                  storyContent.staticChapters?.["photo-puzzle"] ??
                  PHOTO_PUZZLE_CONTENT)
                : (storyContent.staticChapters?.["photo-puzzle"] ??
                  PHOTO_PUZZLE_CONTENT)
            }
          />
        );
      case "scratch-cards":
        return (
          <ScratchCardsExperience
            content={
              includeDrafts
                ? (storyContent.staticChapterDrafts?.["scratch-cards"] ??
                  storyContent.staticChapters?.["scratch-cards"] ??
                  SCRATCH_CARDS_CONTENT)
                : (storyContent.staticChapters?.["scratch-cards"] ??
                  SCRATCH_CARDS_CONTENT)
            }
          />
        );
      case "wheel-of-wishes":
        return (
          <SurpriseWheelExperience
            content={
              includeDrafts
                ? (storyContent.staticChapterDrafts?.["wheel-of-wishes"] ??
                  storyContent.staticChapters?.["wheel-of-wishes"] ??
                  SURPRISE_WHEEL_CONTENT)
                : (storyContent.staticChapters?.["wheel-of-wishes"] ??
                  SURPRISE_WHEEL_CONTENT)
            }
          />
        );
      case "our-constellation":
        return (
          <div className="overflow-hidden rounded-3xl bg-[#1b0e15] p-4 text-cream-50">
            <OurConstellationExperience
              content={
                includeDrafts
                  ? (storyContent.staticChapterDrafts?.["our-constellation"] ??
                    storyContent.staticChapters?.["our-constellation"] ??
                    OUR_CONSTELLATION_CONTENT)
                  : (storyContent.staticChapters?.["our-constellation"] ??
                    OUR_CONSTELLATION_CONTENT)
              }
            />
          </div>
        );
      case "personal-letter":
        return (
          <LovePuzzleExperience
            content={
              includeDrafts
                ? (storyContent.staticChapterDrafts?.["personal-letter"] ??
                  storyContent.staticChapters?.["personal-letter"] ??
                  LOVE_PUZZLE_CONTENT)
                : (storyContent.staticChapters?.["personal-letter"] ??
                  LOVE_PUZZLE_CONTENT)
            }
          />
        );
      case "open-when-letters":
        return (
          <OpenWhenLettersExperience
            content={
              includeDrafts
                ? (storyContent.staticChapterDrafts?.["open-when-letters"] ??
                  storyContent.staticChapters?.["open-when-letters"] ??
                  OPEN_WHEN_LETTERS_CONTENT)
                : (storyContent.staticChapters?.["open-when-letters"] ??
                  OPEN_WHEN_LETTERS_CONTENT)
            }
          />
        );
      case "birthday-cake": {
        const bcContent = includeDrafts
          ? (storyContent.staticChapterDrafts?.["birthday-cake"] ??
            storyContent.staticChapters?.["birthday-cake"] ??
            BIRTHDAY_CAKE_CONTENT)
          : (storyContent.staticChapters?.["birthday-cake"] ??
            BIRTHDAY_CAKE_CONTENT);
        const bcPhotos: Chapter13MemoryPhoto[] | undefined =
          bcContent.journeyPhotos?.map((slot) => ({
            id: slot.id,
            order: slot.order,
            signedUrl: slot.signedUrl ?? "",
            alt: slot.alt,
            caption: slot.caption || undefined,
            enabled: slot.enabled,
          }));
        return (
          <div className="overflow-hidden rounded-3xl border border-rose-300/40">
            <Chapter13WorldHost
              photos={bcPhotos}
              dedication={{
                eyebrow: bcContent.finaleEyebrow,
                heading: bcContent.finaleTitle,
                message: bcContent.finaleLine,
                closing: bcContent.finaleSignature,
              }}
              previewDraft={includeDrafts}
              ownerPreview
            />
          </div>
        );
      }
      case "virtual-gifts":
        return (
          <VirtualGiftsExperience
            content={
              includeDrafts
                ? storyContent.staticChapterDrafts?.["virtual-gifts"] ??
                  storyContent.staticChapters?.["virtual-gifts"]
                : storyContent.staticChapters?.["virtual-gifts"]
            }
          />
        );
      case "confetti-fireworks":
        return (
          <ConfettiFireworksExperience
            content={
              includeDrafts
                ? storyContent.staticChapterDrafts?.["confetti-fireworks"] ??
                  storyContent.staticChapters?.["confetti-fireworks"]
                : storyContent.staticChapters?.["confetti-fireworks"]
            }
          />
        );
      case "final-birthday-message":
        return (
          <FinalBirthdayMessageExperience
            content={
              includeDrafts
                ? storyContent.plannedChapterDrafts?.["final-birthday-message"] ??
                  storyContent.plannedChapters?.["final-birthday-message"]
                : storyContent.plannedChapters?.["final-birthday-message"]
            }
          />
        );
      case "future-chapter":
        return (
          <Chapter16Placeholder
            content={
              includeDrafts
                ? storyContent.plannedChapterDrafts?.["future-chapter"] ??
                  storyContent.plannedChapters?.["future-chapter"]
                : storyContent.plannedChapters?.["future-chapter"]
            }
          />
        );
      case "will-you-marry-me":
        return (
          <ProposalExperience
            content={
              includeDrafts
                ? storyContent.plannedChapterDrafts?.["will-you-marry-me"] ??
                  storyContent.plannedChapters?.["will-you-marry-me"]
                : storyContent.plannedChapters?.["will-you-marry-me"]
            }
          />
        );
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      <GlassCard variant="rose" className="min-w-0 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
              <Eye className="h-3.5 w-3.5" />
              Preview Studio
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Isolated Guest &amp; Responsive Preview
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Uses a real same-origin iframe for mobile viewports so CSS media
              queries and breakpoints evaluate accurately. Completely isolated
              from <code>ascu:guest-progression:v1</code>.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-white/85 p-3.5">
          <div className="flex min-w-0 w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-1">
            <label htmlFor="preview-target-select" className="sr-only">
              Select preview target
            </label>
            <select
              id="preview-target-select"
              value={target}
              onChange={(e) => setTarget(e.target.value as PreviewTarget)}
              className="w-full min-w-0 max-w-full rounded-full border border-rose-400/30 bg-cream-50 px-4 py-2 text-xs font-semibold text-ink-900 focus:border-rose-400/60 focus:outline-none sm:w-auto"
            >
              <option value="garden-progression">
                Garden States Simulator (Locked / Next / Completed)
              </option>
              {PREVIEWABLE_CHAPTERS.map((chapter) => (
                <option key={chapter.slug} value={chapter.slug}>
                  {chapter.order}. {chapter.title}
                </option>
              ))}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 px-2 text-xs font-medium text-ink-700">
              <input
                type="checkbox"
                checked={includeDrafts}
                onChange={(e) => setIncludeDrafts(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
              Include Drafts ({includeDrafts ? "Draft + Published" : "Published Only"})
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 px-2 text-xs font-medium text-ink-700">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
              Reduced Motion
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "desktop", label: "Desktop", icon: Monitor },
                { id: "mobile-390", label: "390 × 844", icon: Smartphone },
                { id: "mobile-360", label: "360 × 800", icon: Smartphone },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id)}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    viewport === vp.id
                      ? "bg-rose-500 text-cream-50"
                      : "bg-cream-50 text-ink-700 hover:bg-blush-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {vp.label}
                </button>
              );
            })}
          </div>
        </div>
      </GlassCard>

      <ResponsivePreviewFrame viewport={viewport} reducedMotion={reducedMotion}>
        <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
          {renderChapterPreview()}
        </MotionConfig>
      </ResponsivePreviewFrame>
    </div>
  );
}
