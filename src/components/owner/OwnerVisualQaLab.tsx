"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MotionConfig } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Monitor,
  Smartphone,
  Tablet,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { Chapter16Placeholder } from "@/components/story/Chapter16Placeholder";
import { ConfettiFireworksExperience } from "@/components/story/ConfettiFireworksExperience";
import { FinalBirthdayMessageExperience } from "@/components/story/FinalBirthdayMessageExperience";
import { LovePuzzleExperience } from "@/components/story/LovePuzzleExperience";
import { LoveQuizExperience } from "@/components/story/LoveQuizExperience";
import { MemoriesGalleryExperience } from "@/components/story/MemoriesGalleryExperience";
import { OpenWhenLettersExperience } from "@/components/story/OpenWhenLettersExperience";
import { OurConstellationExperience } from "@/components/story/OurConstellationExperience";
import { PhotoPuzzleExperience } from "@/components/story/PhotoPuzzleExperience";
import { ProposalExperience } from "@/components/story/ProposalExperience";
import { RelationshipTimelineExperience } from "@/components/story/RelationshipTimelineExperience";
import { ScratchCardsExperience } from "@/components/story/ScratchCardsExperience";
import { SurpriseWheelExperience } from "@/components/story/SurpriseWheelExperience";
import { TenReasonsExperience } from "@/components/story/TenReasonsExperience";
import { TreasureHuntExperience } from "@/components/story/TreasureHuntExperience";
import { VirtualGiftsExperience } from "@/components/story/VirtualGiftsExperience";
import { LOVE_QUIZ_CONTENT } from "@/lib/adventures/quiz-data";
import { OUR_CONSTELLATION_CONTENT } from "@/lib/adventures/constellation-data";
import { LOVE_PUZZLE_CONTENT } from "@/lib/adventures/love-puzzle-data";
import { OPEN_WHEN_LETTERS_CONTENT } from "@/lib/adventures/open-when-letters-data";
import { PHOTO_PUZZLE_CONTENT } from "@/lib/adventures/photo-puzzle-data";
import { SCRATCH_CARDS_CONTENT } from "@/lib/adventures/scratch-cards-data";
import { SURPRISE_WHEEL_CONTENT } from "@/lib/adventures/surprise-wheel-data";
import { TREASURE_HUNT_CONTENT } from "@/lib/adventures/treasure-hunt-data";
import {
  OWNER_CHAPTER_REGISTRY,
  type CmsEditorWorkspace,
} from "@/lib/owner/chapter-registry";
import type { ChapterDestinationSlug } from "@/lib/garden/types";
import type { StoryContentBundle } from "@/lib/story/types";

type QaViewport = "desktop" | "tablet-768" | "mobile-390" | "mobile-360";

const QA_CHAPTERS = OWNER_CHAPTER_REGISTRY.filter(
  (c) => c.slug !== "birthday-cake",
);

const QA_VIEWPORTS: Record<
  QaViewport,
  { label: string; width: string; height: number }
> = {
  desktop: { label: "Desktop (1280px)", width: "100%", height: 760 },
  "tablet-768": { label: "Tablet (768×1024)", width: "768px", height: 900 },
  "mobile-390": { label: "Mobile (390×844)", width: "390px", height: 844 },
  "mobile-360": { label: "Small (360×800)", width: "360px", height: 800 },
};

interface DomAuditResult {
  overflowPx: number;
  brokenImages: number;
  smallTextCount: number;
  checkedAt: string;
}

interface OwnerVisualQaLabProps {
  storyContent: StoryContentBundle;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
}

export function OwnerVisualQaLab({
  storyContent,
  onOpenEditor,
}: OwnerVisualQaLabProps) {
  const [slug, setSlug] = useState<ChapterDestinationSlug>("relationship-timeline");
  const [viewport, setViewport] = useState<QaViewport>("mobile-390");
  const [mode, setMode] = useState<"draft" | "published">("draft");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [audit, setAudit] = useState<DomAuditResult | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  const chapterDef = QA_CHAPTERS.find((c) => c.slug === slug) ?? QA_CHAPTERS[0];
  const spec = QA_VIEWPORTS[viewport];

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const setup = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      doc.open();
      doc.write(
        "<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'></head><body class='min-h-full bg-cream-50 text-ink-900 antialiased p-4'></body></html>",
      );
      doc.close();
      for (const node of document.querySelectorAll(
        'link[rel="stylesheet"], style',
      )) {
        doc.head.appendChild(node.cloneNode(true));
      }
      setMountNode(doc.body);
    };
    setup();
  }, [viewport]);

  const runDomCheck = () => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    const root = doc.documentElement;
    const overflowPx = Math.max(0, root.scrollWidth - root.clientWidth);
    const imgs = Array.from(doc.querySelectorAll("img"));
    const brokenImages = imgs.filter(
      (img) => !img.complete || img.naturalWidth === 0,
    ).length;
    const textEls = Array.from(doc.querySelectorAll("p, span, button, a, li"));
    let smallTextCount = 0;
    for (const el of textEls) {
      const fs = parseFloat(
        iframeRef.current?.contentWindow?.getComputedStyle(el).fontSize ?? "14",
      );
      if (fs > 0 && fs < 11) smallTextCount += 1;
    }
    setAudit({
      overflowPx,
      brokenImages,
      smallTextCount,
      checkedAt: new Date().toLocaleTimeString(),
    });
  };

  const renderTarget = () => {
    const useDraft = mode === "draft";
    switch (slug) {
      case "relationship-timeline":
        return (
          <RelationshipTimelineExperience
            items={
              useDraft
                ? storyContent.timeline
                : storyContent.timeline.filter((e) => e.isPublished)
            }
          />
        );
      case "memories-gallery":
        return (
          <MemoriesGalleryExperience
            items={
              useDraft
                ? storyContent.memories
                : storyContent.memories.filter((m) => m.isPublished)
            }
          />
        );
      case "ten-reasons":
        return (
          <TenReasonsExperience
            items={
              useDraft
                ? storyContent.reasons
                : storyContent.reasons.filter((r) => r.isPublished)
            }
          />
        );
      case "story-quiz":
        return (
          <LoveQuizExperience
            content={
              useDraft
                ? (storyContent.quiz ?? LOVE_QUIZ_CONTENT)
                : (storyContent.publishedQuiz ?? LOVE_QUIZ_CONTENT)
            }
          />
        );
      case "treasure-hunt":
        return (
          <TreasureHuntExperience
            content={
              useDraft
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
              useDraft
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
              useDraft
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
              useDraft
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
          <OurConstellationExperience
            content={
              useDraft
                ? (storyContent.staticChapterDrafts?.["our-constellation"] ??
                  storyContent.staticChapters?.["our-constellation"] ??
                  OUR_CONSTELLATION_CONTENT)
                : (storyContent.staticChapters?.["our-constellation"] ??
                  OUR_CONSTELLATION_CONTENT)
            }
          />
        );
      case "personal-letter":
        return (
          <LovePuzzleExperience
            content={
              useDraft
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
              useDraft
                ? (storyContent.staticChapterDrafts?.["open-when-letters"] ??
                  storyContent.staticChapters?.["open-when-letters"] ??
                  OPEN_WHEN_LETTERS_CONTENT)
                : (storyContent.staticChapters?.["open-when-letters"] ??
                  OPEN_WHEN_LETTERS_CONTENT)
            }
          />
        );
      case "virtual-gifts":
        return (
          <VirtualGiftsExperience
            content={
              useDraft
                ? storyContent.staticChapterDrafts?.["virtual-gifts"]
                : storyContent.staticChapters?.["virtual-gifts"]
            }
          />
        );
      case "confetti-fireworks":
        return (
          <ConfettiFireworksExperience
            content={
              useDraft
                ? storyContent.staticChapterDrafts?.["confetti-fireworks"]
                : storyContent.staticChapters?.["confetti-fireworks"]
            }
          />
        );
      case "final-birthday-message":
        return (
          <FinalBirthdayMessageExperience
            content={
              useDraft
                ? storyContent.plannedChapterDrafts?.["final-birthday-message"]
                : storyContent.plannedChapters?.["final-birthday-message"]
            }
          />
        );
      case "future-chapter":
        return (
          <Chapter16Placeholder
            content={
              useDraft
                ? storyContent.plannedChapterDrafts?.["future-chapter"]
                : storyContent.plannedChapters?.["future-chapter"]
            }
          />
        );
      case "will-you-marry-me":
        return (
          <ProposalExperience
            content={
              useDraft
                ? storyContent.plannedChapterDrafts?.["will-you-marry-me"]
                : storyContent.plannedChapters?.["will-you-marry-me"]
            }
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <FlaskConical className="h-3.5 w-3.5" />
              Visual Quality Assurance Lab
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Multi-Viewport DOM &amp; Visual Inspection (Chapters 1–12 &amp; 14–17)
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Compare Draft vs Published rendering across Desktop, Tablet (768px),
              and Mobile (390px / 360px) frames, and inspect real rendered DOM
              overflow, broken images, and text readability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={runDomCheck}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-cream-50 shadow-sm hover:brightness-105"
            >
              Run Live DOM Check
            </button>
            {chapterDef.editorWorkspace ? (
              <button
                type="button"
                onClick={() =>
                  onOpenEditor(chapterDef.editorWorkspace as CmsEditorWorkspace)
                }
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-blush-100"
              >
                Open Editor
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <select
            aria-label="Select chapter for Visual QA"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value as ChapterDestinationSlug);
              setAudit(null);
            }}
            className="rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 font-semibold text-ink-900"
          >
            {QA_CHAPTERS.map((ch) => (
              <option key={ch.slug} value={ch.slug}>
                Ch {ch.order}: {ch.title}
              </option>
            ))}
          </select>

          <div className="flex rounded-full border border-rose-400/25 bg-white p-0.5">
            {(["draft", "published"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setAudit(null);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 font-semibold capitalize ${
                  mode === m ? "bg-rose-500 text-cream-50" : "text-ink-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink-700">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Reduced Motion
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              { id: "desktop", icon: Monitor },
              { id: "tablet-768", icon: Tablet },
              { id: "mobile-390", icon: Smartphone },
              { id: "mobile-360", icon: Smartphone },
            ] as const
          ).map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setViewport(id);
                setAudit(null);
              }}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium ${
                viewport === id
                  ? "bg-rose-500 text-cream-50"
                  : "border border-rose-400/20 bg-white text-ink-700"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {QA_VIEWPORTS[id].label}
            </button>
          ))}
        </div>

        {audit ? (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-3 text-xs">
            <span className="font-semibold text-ink-900">
              DOM Check ({audit.checkedAt}):
            </span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                audit.overflowPx === 0 ? "text-ink-800" : "text-rose-600"
              }`}
            >
              {audit.overflowPx === 0 ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-rose-500" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
              )}
              Overflow: {audit.overflowPx}px
            </span>
            <span className="font-semibold text-ink-800">
              Broken images: {audit.brokenImages}
            </span>
            <span className="font-semibold text-ink-800">
              Sub-11px text nodes: {audit.smallTextCount}
            </span>
          </div>
        ) : null}
      </GlassCard>

      <div className="overflow-x-auto rounded-3xl border border-rose-400/20 bg-white/60 p-4">
        <div
          className="mx-auto overflow-hidden rounded-[2rem] border-4 border-rose-400/30 bg-cream-50 shadow-lg"
          style={{ width: spec.width, minWidth: spec.width }}
        >
          <iframe
            ref={iframeRef}
            title={`Visual QA ${spec.label}`}
            className="block w-full border-0 bg-cream-50"
            style={{ width: spec.width, height: `${spec.height}px` }}
          />
          {mountNode
            ? createPortal(
                <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
                  {renderTarget()}
                </MotionConfig>,
                mountNode,
              )
            : null}
        </div>
      </div>
    </div>
  );
}
