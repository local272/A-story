"use client";

import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Sparkles } from "lucide-react";

import { GoldDivider } from "@/components/design-system/GoldDivider";
import BirthdayCakeExperience from "@/components/story/BirthdayCakeExperience";
import Image from "next/image";

import { LovePuzzleExperience } from "@/components/story/LovePuzzleExperience";
import { LoveQuizExperience } from "@/components/story/LoveQuizExperience";
import { PhotoPuzzleExperience } from "@/components/story/PhotoPuzzleExperience";
import { ScratchCardsExperience } from "@/components/story/ScratchCardsExperience";
import { MemoriesGalleryExperience } from "@/components/story/MemoriesGalleryExperience";
import { OurConstellationExperience } from "@/components/story/OurConstellationExperience";
import { OUR_CONSTELLATION_CONTENT } from "@/lib/adventures/constellation-data";
import { LOVE_PUZZLE_CONTENT } from "@/lib/adventures/love-puzzle-data";
import { LOVE_QUIZ_CONTENT } from "@/lib/adventures/quiz-data";
import { PHOTO_PUZZLE_CONTENT } from "@/lib/adventures/photo-puzzle-data";
import { SCRATCH_CARDS_CONTENT } from "@/lib/adventures/scratch-cards-data";
import { RelationshipTimelineExperience } from "@/components/story/RelationshipTimelineExperience";
import { SURPRISE_WHEEL_CONTENT } from "@/lib/adventures/surprise-wheel-data";
import { SurpriseWheelExperience } from "@/components/story/SurpriseWheelExperience";
import { TenReasonsExperience } from "@/components/story/TenReasonsExperience";
import { OpenWhenLettersExperience } from "@/components/story/OpenWhenLettersExperience";
import { TreasureHuntExperience } from "@/components/story/TreasureHuntExperience";
import { TREASURE_HUNT_CONTENT } from "@/lib/adventures/treasure-hunt-data";
import { OPEN_WHEN_LETTERS_CONTENT } from "@/lib/adventures/open-when-letters-data";
import type { GardenChapterNode } from "@/lib/garden/types";
import type { StoryContentBundle } from "@/lib/story/types";

interface GardenChapterShellProps {
  chapter: GardenChapterNode;
  storyContent: StoryContentBundle;
  onReturn: () => void;
  onChapterCompleted?: (chapterSlug: string) => void;
  isChapterCompleted?: boolean;
  ownerPreview?: boolean;
  viewedReasonNumbers?: number[];
  onReasonViewed?: (reasonNumber: number) => void;
}

export function GardenChapterShell({
  chapter,
  storyContent,
  onReturn,
  onChapterCompleted,
  isChapterCompleted,
  ownerPreview,
  viewedReasonNumbers,
  onReasonViewed,
}: GardenChapterShellProps) {
  const prefersReduced = useReducedMotion();
  const isConstellation = chapter.slug === "our-constellation";
  const isLovePuzzle = chapter.slug === "personal-letter";
  const isTreasureHunt = chapter.slug === "treasure-hunt";
  const isPhotoPuzzle = chapter.slug === "photo-puzzle";
  const isScratchCards = chapter.slug === "scratch-cards";
  const isOpenWhenLetters = chapter.slug === "open-when-letters";
  const isBirthdayCake = chapter.slug === "birthday-cake";
  const isFullBleed = isLovePuzzle || isTreasureHunt;
  // The birthday header needs room for a long chapter label, so on phones the
  // return button stays compact and the label waits for a wider screen.
  const compactHeader = isFullBleed || isBirthdayCake;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onReturn();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onReturn]);

  const isPhase4Chapter =
    chapter.slug === "relationship-timeline" ||
    chapter.slug === "memories-gallery" ||
    chapter.slug === "ten-reasons" ||
    chapter.slug === "birthday-cake" ||
    chapter.slug === "story-quiz" ||
    chapter.slug === "wheel-of-wishes" ||
    chapter.slug === "our-constellation" ||
    chapter.slug === "treasure-hunt" ||
    chapter.slug === "personal-letter" ||
    chapter.slug === "open-when-letters" ||
    chapter.slug === "photo-puzzle" ||
    chapter.slug === "scratch-cards";

  return (
    <motion.section
      key={chapter.slug}
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
      transition={{
        duration: prefersReduced ? 0.2 : 0.5,
        ease: [0.22, 1, 0.36, 1],
      }}
      aria-label={chapter.title}
      className={`relative z-20 flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-10 sm:py-8 ${
        isConstellation ? "bg-[#0e0818] text-cream-50" : ""
      } ${isLovePuzzle ? "bg-[radial-gradient(circle_at_50%_0%,#ffe9ef_0%,#fbd8e0_46%,#f7c8d3_100%)]" : ""} ${
        isTreasureHunt
          ? "bg-[radial-gradient(circle_at_50%_0%,#fdf4e4_0%,#fbe8d6_46%,#f7d8c8_100%)]"
          : ""
      }`}
    >
      {/* Top return bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <button
          type="button"
          onClick={onReturn}
          className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-400/30 bg-white/85 px-4 py-2.5 text-[13px] font-medium text-rose-600 shadow-[0_8px_22px_-10px_rgba(159,59,92,0.22)] transition hover:border-rose-400/60 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 sm:min-h-[48px] sm:gap-2 sm:px-5 sm:text-sm ${
            compactHeader ? "shrink-0" : ""
          }`}
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Garden
        </button>

        <span
          className={`text-xs font-medium uppercase tracking-[0.22em] ${
            isConstellation ? "text-blush-200/80" : "text-rose-500/80"
          } ${
            compactHeader ? "hidden whitespace-nowrap sm:block" : ""
          }`}
        >
          {chapter.group} · {String(chapter.order).padStart(2, "0")}
        </span>
      </div>

      {isConstellation ? (
        <div className="flex w-full flex-1 flex-col">
          <OurConstellationExperience
            content={OUR_CONSTELLATION_CONTENT}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
              ) : isLovePuzzle ? (
          <div className="flex w-full flex-1 flex-col">
            <LovePuzzleExperience
              content={LOVE_PUZZLE_CONTENT}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          </div>
        ) : isTreasureHunt ? (
        <div className="flex w-full flex-1 flex-col justify-center py-2 sm:py-4">
          <TreasureHuntExperience
            content={TREASURE_HUNT_CONTENT}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
      ) : isPhotoPuzzle ? (
        <div className="flex w-full flex-1 flex-col">
          <PhotoPuzzleExperience
            content={PHOTO_PUZZLE_CONTENT}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
      ) : isScratchCards ? (
        <div className="flex w-full flex-1 flex-col">
          <ScratchCardsExperience
            content={SCRATCH_CARDS_CONTENT}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
              ) : isOpenWhenLetters ? (
        <div className="flex w-full flex-1 flex-col">
          <OpenWhenLettersExperience
            content={OPEN_WHEN_LETTERS_CONTENT}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
      ) : (
        <div className="mx-auto my-auto flex w-full max-w-5xl flex-col items-center py-8 text-center">
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-rose-400/25 bg-white/85 shadow-[0_18px_40px_-14px_rgba(196,84,120,0.3)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-full bg-blush-200/50 blur-lg"
          />
                    <Image
            src={chapter.flowerSrc}
            alt=""
            width={68}
            height={68}
            loading="lazy"
            className="relative h-16 w-16 select-none object-contain"
          />
        </div>

        <p className="font-display text-3xl font-medium text-rose-500 sm:text-4xl">
          {chapter.subtitle}
        </p>
        <h1 className="mt-1 font-display text-4xl font-medium text-ink-900 sm:text-5xl">
          {chapter.title}
        </h1>

        <GoldDivider className="my-5" />

        {chapter.slug === "relationship-timeline" ? (
          <RelationshipTimelineExperience
            items={storyContent.timeline}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        ) : chapter.slug === "memories-gallery" ? (
          <MemoriesGalleryExperience
            items={storyContent.memories}
            onCompleted={onChapterCompleted}
          />
        ) : chapter.slug === "ten-reasons" ? (
          <TenReasonsExperience
            items={storyContent.reasons}
            viewedReasonNumbers={viewedReasonNumbers}
            onReasonViewed={onReasonViewed}
            onCompleted={onChapterCompleted}
            isChapterCompleted={isChapterCompleted}
          />
                ) : chapter.slug === "birthday-cake" ? (
          <BirthdayCakeExperience
            onCompleted={onChapterCompleted}
            onReturn={onReturn}
            isChapterCompleted={isChapterCompleted}
            ownerPreview={ownerPreview}
          />

        ) : chapter.slug === "story-quiz" ? (
          <>
            {storyContent.quizError ? (
              <div
                role="alert"
                className="mb-4 rounded-2xl border border-rose-400/30 bg-white/90 px-4 py-3 text-sm text-rose-600 shadow-sm"
              >
                Quiz content could not be loaded. Showing sample questions.
              </div>
            ) : null}
            <LoveQuizExperience
              content={storyContent.quiz ?? LOVE_QUIZ_CONTENT}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          </>
        ) : chapter.slug === "wheel-of-wishes" ? (
          <SurpriseWheelExperience
            content={SURPRISE_WHEEL_CONTENT}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
            isChapterCompleted={isChapterCompleted}
          />
        ) : !isPhase4Chapter ? (
          <div className="glass-panel-rose w-full max-w-xl rounded-3xl p-7 text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
              <Sparkles className="h-3 w-3" />
              Reserved Placeholder
            </p>
            <p className="mt-4 font-display text-lg italic leading-relaxed text-ink-700">
              {chapter.placeholderNote}
            </p>
          </div>
        ) : null}
      </div>
      )}

      {/* Bottom return action for mobile thumb comfort */}
      <div className="flex justify-center pb-2 pt-4">
        <button
          type="button"
          onClick={onReturn}
          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to the Garden
        </button>
      </div>
    </motion.section>
  );
}
