"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import {
  resolveChapterDesignPresentation,
  type ChapterDesignMetadata,
} from "@/lib/owner/design-tokens";
import { ArrowLeft, Sparkles } from "lucide-react";

import { GoldDivider } from "@/components/design-system/GoldDivider";
import { ChapterPreparingState } from "@/components/garden/ChapterPreparingState";
import BirthdayCakeExperience from "@/components/story/BirthdayCakeExperience";
import { Chapter13WorldHost } from "@/components/story/ch13-world/Chapter13WorldHost";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";
import { Chapter16Placeholder } from "@/components/story/Chapter16Placeholder";
import { ConfettiFireworksExperience } from "@/components/story/ConfettiFireworksExperience";
import { FinalBirthdayMessageExperience } from "@/components/story/FinalBirthdayMessageExperience";
import { ProposalExperience } from "@/components/story/ProposalExperience";
import { VirtualGiftsExperience } from "@/components/story/VirtualGiftsExperience";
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
import { areAllTenReasonsPublished } from "@/lib/story/ten-reasons-gate";

type HeaderVariant =
  | "editorial"
  | "gallery"
  | "keepsake"
  | "playful"
  | "celebration"
  | "default";

interface ChapterShellTheme {
  headerVariant?: HeaderVariant;
  sectionBgClass?: string;
}

/**
 * Subject-specific shell themes for eligible chapters.
 * Protected chapters (13, 15, 16, 17) are intentionally omitted so they keep
 * their exact default shell layout and styling.
 */
const CHAPTER_SHELL_THEMES: Record<string, ChapterShellTheme> = {
  "relationship-timeline": {
    headerVariant: "editorial",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_20%_0%,#fffaf6_0%,#fdf1f4_55%,#fae6ec_100%)]",
  },
  "memories-gallery": {
    headerVariant: "gallery",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fffcfa_0%,#fdf3f6_55%,#f9e9ee_100%)]",
  },
  "ten-reasons": {
    headerVariant: "keepsake",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_10%,#fff8fa_0%,#fdeef3_52%,#fadce6_100%)]",
  },
  "story-quiz": {
    headerVariant: "playful",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_80%_0%,#fff9f3_0%,#fdecf0_52%,#fbdce6_100%)]",
  },
  "photo-puzzle": {
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fffaf6_0%,#fdeef3_52%,#f8dce6_100%)]",
  },
  "scratch-cards": {
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fff8f2_0%,#fdebe8_50%,#fad6e2_100%)]",
  },
  "wheel-of-wishes": {
    headerVariant: "celebration",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fffaf4_0%,#fdebf0_50%,#f9d8e4_100%)]",
  },
  "open-when-letters": {
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fff9f0_0%,#fcedee_52%,#f8dce4_100%)]",
  },
  "virtual-gifts": {
    headerVariant: "keepsake",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fff8f5_0%,#fdecf1_52%,#fadce6_100%)]",
  },
  "confetti-fireworks": {
    headerVariant: "celebration",
    sectionBgClass:
      "bg-[radial-gradient(circle_at_50%_0%,#fff9f5_0%,#fceaf0_48%,#f6d5e3_100%)]",
  },
};

const PROTECTED_CHAPTER_SLUGS = new Set([
  "birthday-cake",
  "final-birthday-message",
  "future-chapter",
  "will-you-marry-me",
]);

interface ChapterTransitionChoreography {
  initial: Record<string, number>;
  animate: Record<string, number>;
  exit: Record<string, number>;
  duration: number;
}

function getChapterTransition(
  slug: string,
  prefersReduced: boolean,
): ChapterTransitionChoreography {
  if (prefersReduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      duration: 0.18,
    };
  }
  switch (slug) {
    case "relationship-timeline":
      return {
        initial: { opacity: 0, y: 26 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -16 },
        duration: 0.58,
      };
    case "memories-gallery":
      return {
        initial: { opacity: 0, scale: 0.94 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.02 },
        duration: 0.55,
      };
    case "ten-reasons":
    case "open-when-letters":
    case "virtual-gifts":
      return {
        initial: { opacity: 0, y: 18, scale: 0.985 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 12, scale: 0.99 },
        duration: 0.52,
      };
    case "our-constellation":
      return {
        initial: { opacity: 0, scale: 1.04 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.97 },
        duration: 0.65,
      };
    case "confetti-fireworks":
    case "final-birthday-message":
    case "future-chapter":
    case "will-you-marry-me":
      return {
        initial: { opacity: 0, y: 20, scale: 0.97 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, scale: 1.02 },
        duration: 0.6,
      };
    default:
      return {
        initial: { opacity: 0, scale: 0.96 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.03 },
        duration: 0.5,
      };
  }
}

interface GardenChapterShellProps {
  chapter: GardenChapterNode;
  storyContent: StoryContentBundle;
  chapterDesign?: ChapterDesignMetadata;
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
  chapterDesign,
  onReturn,
  onChapterCompleted,
  isChapterCompleted,
  ownerPreview,
  viewedReasonNumbers,
  onReasonViewed,
}: GardenChapterShellProps) {
  const systemPrefersReduced = useReducedMotion();
  const isProtectedChapter = PROTECTED_CHAPTER_SLUGS.has(chapter.slug);
  const chapterPresentation = useMemo(
    () =>
      resolveChapterDesignPresentation(
        isProtectedChapter ? undefined : chapterDesign,
      ),
    [isProtectedChapter, chapterDesign],
  );
  const prefersReduced =
    systemPrefersReduced || chapterPresentation.reducedMotion === true;
  const isConstellation = chapter.slug === "our-constellation";
  const isLovePuzzle = chapter.slug === "personal-letter";
  const isTreasureHunt = chapter.slug === "treasure-hunt";
  const isPhotoPuzzle = chapter.slug === "photo-puzzle";
  const isScratchCards = chapter.slug === "scratch-cards";
  const isOpenWhenLetters = chapter.slug === "open-when-letters";
  const isBirthdayCake = chapter.slug === "birthday-cake";
  const ch13Content = storyContent.staticChapters?.["birthday-cake"];
  const ch13ReadyForGuest =
    storyContent.staticChapterMeta?.["birthday-cake"]?.state === "published" &&
    Boolean(ch13Content) &&
    !ch13Content?.isSampleContent;
  const ch13CanOpen = Boolean(ownerPreview) || ch13ReadyForGuest;
  const [ch13UseFallback, setCh13UseFallback] = useState(false);
  const handleCh13WebGLUnavailable = useCallback(() => {
    setCh13UseFallback(true);
  }, []);
  const isCh13WorldActive = isBirthdayCake && ch13CanOpen && !ch13UseFallback;
  const isFullBleed = isLovePuzzle || isTreasureHunt;
  const shellTheme = CHAPTER_SHELL_THEMES[chapter.slug];
  const headerVariant: HeaderVariant = shellTheme?.headerVariant ?? "default";
  // The birthday header needs room for a long chapter label, so on phones the
  // return button stays compact and the label waits for a wider screen.
  const compactHeader = isFullBleed || isBirthdayCake;

  useEffect(() => {
    if (isCh13WorldActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onReturn();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCh13WorldActive, onReturn]);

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
    chapter.slug === "scratch-cards" ||
    chapter.slug === "virtual-gifts" ||
    chapter.slug === "confetti-fireworks" ||
    chapter.slug === "final-birthday-message" ||
    chapter.slug === "future-chapter" ||
    chapter.slug === "will-you-marry-me";

  const photoPuzzleContent =
    storyContent.staticChapters?.["photo-puzzle"] ?? PHOTO_PUZZLE_CONTENT;
  const photoPuzzleReadyForGuest =
    storyContent.staticChapterMeta?.["photo-puzzle"]?.state === "published" &&
    !photoPuzzleContent.isSampleContent;
  const scratchCardsContent =
    storyContent.staticChapters?.["scratch-cards"] ?? SCRATCH_CARDS_CONTENT;
  const scratchCardsReadyForGuest =
    storyContent.staticChapterMeta?.["scratch-cards"]?.state === "published" &&
    !scratchCardsContent.isSampleContent;
  const treasureHuntContent =
    storyContent.staticChapters?.["treasure-hunt"] ?? TREASURE_HUNT_CONTENT;
  const treasureHuntReadyForGuest =
    storyContent.staticChapterMeta?.["treasure-hunt"]?.state === "published" &&
    !treasureHuntContent.isSampleContent;
  const virtualGiftsContent = storyContent.staticChapters?.["virtual-gifts"];
  const virtualGiftsReadyForGuest =
    storyContent.staticChapterMeta?.["virtual-gifts"]?.state === "published" &&
    !virtualGiftsContent?.isSampleContent;
  const confettiFireworksContent =
    storyContent.staticChapters?.["confetti-fireworks"];
  const confettiFireworksReadyForGuest =
    storyContent.staticChapterMeta?.["confetti-fireworks"]?.state === "published" &&
    !confettiFireworksContent?.isSampleContent;
  const futureChapterContent =
    storyContent.plannedChapters?.["future-chapter"];
  const futureChapterReadyForGuest =
    storyContent.plannedChapterMeta?.["future-chapter"]?.state === "published" &&
    !futureChapterContent?.isSampleContent;
  const willYouMarryMeContent =
    storyContent.plannedChapters?.["will-you-marry-me"];
  const willYouMarryMeReadyForGuest =
    storyContent.plannedChapterMeta?.["will-you-marry-me"]?.state === "published" &&
    !willYouMarryMeContent?.isSampleContent;

  const transitionSpec = getChapterTransition(chapter.slug, prefersReduced);

  const ch13Photos: Chapter13MemoryPhoto[] | undefined = useMemo(() => {
    const raw = ch13Content?.journeyPhotos;
    if (!raw || raw.length === 0) return undefined;
    return raw.map((slot) => ({
      id: slot.id,
      order: slot.order,
      signedUrl: slot.signedUrl ?? "",
      alt: slot.alt,
      caption: slot.caption || undefined,
      enabled: slot.enabled,
    }));
  }, [ch13Content]);

  const ch13Dedication = useMemo(
    () =>
      ch13Content
        ? {
            eyebrow: ch13Content.finaleEyebrow,
            heading: ch13Content.finaleTitle,
            message: ch13Content.finaleLine,
            closing: ch13Content.finaleSignature,
          }
        : undefined,
    [ch13Content],
  );

  if (isCh13WorldActive) {
    return (
      <motion.section
        key={`${chapter.slug}-3d`}
        initial={transitionSpec.initial}
        animate={transitionSpec.animate}
        exit={transitionSpec.exit}
        transition={{
          duration: transitionSpec.duration,
          ease: [0.22, 1, 0.36, 1],
        }}
        aria-label={chapter.title}
        className="relative z-20 h-dvh w-full overflow-hidden bg-[#fde8e4] p-0"
      >
        <Chapter13WorldHost
          photos={ch13Photos}
          dedication={ch13Dedication}
          onCompleted={ownerPreview ? undefined : onChapterCompleted}
          onReturn={onReturn}
          isChapterCompleted={isChapterCompleted}
          ownerPreview={ownerPreview}
          onWebGLUnavailable={handleCh13WebGLUnavailable}
        />
      </motion.section>
    );
  }

  const sectionNode = (
    <motion.section
      key={chapter.slug}
      initial={transitionSpec.initial}
      animate={transitionSpec.animate}
      exit={transitionSpec.exit}
      transition={{
        duration: transitionSpec.duration,
        ease: [0.22, 1, 0.36, 1],
      }}
      aria-label={chapter.title}
      style={
        isProtectedChapter
          ? undefined
          : (chapterPresentation.styleVars as CSSProperties)
      }
      {...(isProtectedChapter ? {} : chapterPresentation.dataAttributes)}
      className={`relative z-20 flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-10 sm:py-8 ${
        isBirthdayCake ? "overflow-x-clip" : ""
      } ${
        isConstellation ? "bg-[#1b0e15] text-cream-50" : ""
      } ${isLovePuzzle ? "bg-[radial-gradient(circle_at_50%_0%,#ffe9ef_0%,#fbd8e0_46%,#f7c8d3_100%)]" : ""} ${
        isTreasureHunt
          ? "bg-[radial-gradient(circle_at_50%_0%,#fdf4e4_0%,#fbe8d6_46%,#f7d8c8_100%)]"
          : ""
      } ${shellTheme?.sectionBgClass ?? ""}`}
    >
      {/* Top return bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={onReturn}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-400/30 bg-white/85 px-4 py-2.5 text-[13px] font-medium text-rose-600 shadow-[0_8px_22px_-10px_rgba(159,59,92,0.22)] transition hover:border-rose-400/60 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 sm:min-h-[48px] sm:gap-2 sm:px-5 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Garden
        </button>

        <span
          className={`min-w-0 truncate text-right text-[11px] font-medium uppercase tracking-[0.18em] sm:text-xs sm:tracking-[0.22em] ${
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
            content={
              storyContent.staticChapters?.["our-constellation"] ??
              OUR_CONSTELLATION_CONTENT
            }
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
      ) : isLovePuzzle ? (
        <div className="flex w-full flex-1 flex-col">
          <LovePuzzleExperience
            content={
              storyContent.staticChapters?.["personal-letter"] ??
              LOVE_PUZZLE_CONTENT
            }
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
      ) : isTreasureHunt ? (
        <div className="flex w-full flex-1 flex-col justify-center py-2 sm:py-4">
          {ownerPreview || treasureHuntReadyForGuest ? (
            <TreasureHuntExperience
              content={treasureHuntContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="photo-puzzle" />
          )}
        </div>
      ) : isPhotoPuzzle ? (
        <div className="flex w-full flex-1 flex-col">
          {ownerPreview || photoPuzzleReadyForGuest ? (
            <PhotoPuzzleExperience
              content={photoPuzzleContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="photo-puzzle" />
          )}
        </div>
      ) : isScratchCards ? (
        <div className="flex w-full flex-1 flex-col">
          {ownerPreview || scratchCardsReadyForGuest ? (
            <ScratchCardsExperience
              content={scratchCardsContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )}
        </div>
      ) : isOpenWhenLetters ? (
        <div className="flex w-full flex-1 flex-col">
          <OpenWhenLettersExperience
            content={
              storyContent.staticChapters?.["open-when-letters"] ??
              OPEN_WHEN_LETTERS_CONTENT
            }
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        </div>
      ) : (
        <div className="mx-auto my-auto flex w-full max-w-5xl flex-col items-center py-6 text-center sm:py-8">
          {headerVariant === "editorial" ? (
            <header className="mb-8 flex w-full max-w-4xl flex-col items-center gap-4 border-b border-rose-400/20 pb-6 sm:flex-row sm:items-end sm:justify-between sm:text-left">
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-rose-400/25 bg-white/90 shadow-[0_12px_28px_-12px_rgba(196,84,120,0.28)]">
                  <Image
                    src={chapter.flowerSrc}
                    alt=""
                    width={48}
                    height={48}
                    loading="lazy"
                    className="h-12 w-12 select-none object-contain"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500">
                    Chapter {String(chapter.order).padStart(2, "0")} · Chronicle
                  </p>
                  <h1 className="mt-0.5 font-display text-3xl font-medium text-ink-900 sm:text-5xl">
                    {chapter.title}
                  </h1>
                </div>
              </div>
              <p className="font-script text-2xl text-rose-500 sm:text-3xl">
                {chapter.subtitle}
              </p>
            </header>
          ) : headerVariant === "gallery" ? (
            <header className="mb-7 flex w-full max-w-4xl flex-col items-center">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-rose-400/20 bg-white/90 px-4 py-1.5 shadow-[0_8px_20px_-12px_rgba(159,59,92,0.22)]">
                <Image
                  src={chapter.flowerSrc}
                  alt=""
                  width={24}
                  height={24}
                  loading="lazy"
                  className="h-5 w-5 select-none object-contain"
                />
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500">
                  Private Exhibition · {String(chapter.order).padStart(2, "0")}
                </span>
              </div>
              <h1 className="mt-3 font-display text-4xl font-medium text-ink-900 sm:text-5xl">
                {chapter.title}
              </h1>
              <p className="mt-1 font-display text-lg italic text-ink-600 sm:text-xl">
                {chapter.subtitle}
              </p>
              <div className="mt-4 h-px w-24 bg-gradient-to-r from-transparent via-rose-400/40 to-transparent" />
            </header>
          ) : headerVariant === "keepsake" ? (
            <header className="mb-6 flex flex-col items-center">
              <div className="relative mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-rose-400/35 bg-white/90 p-1.5 shadow-[0_14px_32px_-14px_rgba(196,84,120,0.3)]">
                <div className="flex h-full w-full items-center justify-center rounded-full border border-rose-300/40 bg-blush-50/70">
                  <Image
                    src={chapter.flowerSrc}
                    alt=""
                    width={52}
                    height={52}
                    loading="lazy"
                    className="h-12 w-12 select-none object-contain"
                  />
                </div>
              </div>
              <p className="font-script text-3xl text-rose-500 sm:text-4xl">
                {chapter.subtitle}
              </p>
              <h1 className="mt-0.5 font-display text-3xl font-medium text-ink-900 sm:text-5xl">
                {chapter.title}
              </h1>
              <GoldDivider className="my-4" />
            </header>
          ) : headerVariant === "playful" ? (
            <header className="mb-6 flex flex-col items-center">
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-14 w-14 -rotate-3 items-center justify-center rounded-2xl border border-rose-400/30 bg-white/95 shadow-[0_12px_26px_-12px_rgba(196,84,120,0.32)]">
                  <Image
                    src={chapter.flowerSrc}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    className="h-10 w-10 select-none object-contain"
                  />
                </div>
                <span className="rounded-full border border-warm-300/50 bg-warm-50/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-600 shadow-xs">
                  Mini Game · {String(chapter.order).padStart(2, "0")}
                </span>
              </div>
              <h1 className="font-display text-3xl font-medium text-ink-900 sm:text-5xl">
                {chapter.title}
              </h1>
              <p className="mt-1 font-display text-xl italic text-rose-500 sm:text-2xl">
                {chapter.subtitle}
              </p>
            </header>
          ) : headerVariant === "celebration" ? (
            <header className="mb-6 flex flex-col items-center">
              <div className="relative mb-4 flex h-20 w-20 items-center justify-center rounded-full border border-warm-300/45 bg-gradient-to-b from-white to-blush-50 shadow-[0_16px_36px_-12px_rgba(224,122,154,0.35)]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.45)_0%,transparent_70%)]"
                />
                <Image
                  src={chapter.flowerSrc}
                  alt=""
                  width={54}
                  height={54}
                  loading="lazy"
                  className="relative h-13 w-13 select-none object-contain"
                />
              </div>
              <p className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/85 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                <Sparkles className="h-3 w-3" />
                {chapter.subtitle}
              </p>
              <h1 className="mt-2 font-display text-3xl font-medium text-ink-900 sm:text-5xl">
                {chapter.title}
              </h1>
              <GoldDivider className="my-4" />
            </header>
          ) : (
            <>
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
            </>
          )}

        {chapter.slug === "relationship-timeline" ? (
          <RelationshipTimelineExperience
            items={storyContent.timeline}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        ) : chapter.slug === "memories-gallery" ? (
          <MemoriesGalleryExperience
            items={storyContent.memories}
            onCompleted={ownerPreview ? undefined : onChapterCompleted}
          />
        ) : chapter.slug === "ten-reasons" ? (
          ownerPreview || areAllTenReasonsPublished(storyContent.reasons) ? (
            <TenReasonsExperience
              items={storyContent.reasons}
              viewedReasonNumbers={viewedReasonNumbers}
              onReasonViewed={ownerPreview ? undefined : onReasonViewed}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
              isChapterCompleted={isChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )
        ) : chapter.slug === "birthday-cake" ? (
          ch13CanOpen ? (
            <BirthdayCakeExperience
              content={ch13Content}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
              onReturn={onReturn}
              isChapterCompleted={isChapterCompleted}
              ownerPreview={ownerPreview}
            />
          ) : (
            <div
              role="status"
              aria-live="polite"
              data-ch13-coming-soon=""
              className="mx-auto my-auto w-full max-w-lg px-2 py-6"
            >
              <div className="relative overflow-hidden rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-blush-100/75 to-blush-200/55 p-7 text-center shadow-[0_26px_60px_-24px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-10">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                  Coming Soon
                </p>
                <h2 className="mt-2 font-display text-2xl font-medium text-ink-900">
                  {chapter.title}
                </h2>
                <p className="mt-3 font-sans text-sm leading-relaxed text-ink-700">
                  This special birthday chapter is still being prepared for you.
                </p>
              </div>
            </div>
          )

        ) : chapter.slug === "story-quiz" ? (
          ownerPreview || storyContent.quiz ? (
            <>
              {storyContent.quizError ? (
                <div
                  role="alert"
                  className="mb-4 rounded-2xl border border-rose-400/30 bg-white/90 px-4 py-3 text-sm text-rose-600 shadow-sm"
                >
                  Quiz content could not be loaded. Showing draft practice questions.
                </div>
              ) : null}
              <LoveQuizExperience
                content={storyContent.quiz ?? LOVE_QUIZ_CONTENT}
                onCompleted={ownerPreview ? undefined : onChapterCompleted}
              />
            </>
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )
        ) : chapter.slug === "wheel-of-wishes" ? (
          <>
            {storyContent.staticChapters?.["wheel-of-wishes"] == null && !ownerPreview ? (
              <div
                role="status"
                aria-live="polite"
                className="mx-auto my-auto w-full max-w-lg px-2 py-6"
              >
                <div className="relative overflow-hidden rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-blush-100/75 to-blush-200/55 p-7 text-center shadow-[0_26px_60px_-24px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-10">
                  <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                    Saved for you
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-medium text-ink-900">
                    {chapter.title}
                  </h2>
                  <p className="mt-3 font-sans text-sm leading-relaxed text-ink-700">
                    This little surprise is still being prepared for you.
                  </p>
                </div>
              </div>
            ) : (
              <SurpriseWheelExperience
                content={storyContent.staticChapters?.["wheel-of-wishes"] ?? SURPRISE_WHEEL_CONTENT}
                onCompleted={ownerPreview ? undefined : onChapterCompleted}
                isChapterCompleted={isChapterCompleted}
              />
            )}
          </>
        ) : chapter.slug === "virtual-gifts" ? (
          ownerPreview || virtualGiftsReadyForGuest ? (
            <VirtualGiftsExperience
              content={virtualGiftsContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )
        ) : chapter.slug === "confetti-fireworks" ? (
          ownerPreview || confettiFireworksReadyForGuest ? (
            <ConfettiFireworksExperience
              content={confettiFireworksContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )
        ) : chapter.slug === "final-birthday-message" ? (
          <FinalBirthdayMessageExperience
            content={storyContent.plannedChapters?.["final-birthday-message"]}
          />
        ) : chapter.slug === "future-chapter" ? (
          ownerPreview || futureChapterReadyForGuest ? (
            <Chapter16Placeholder
              content={futureChapterContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
              ownerPreview={ownerPreview}
            />
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )
        ) : chapter.slug === "will-you-marry-me" ? (
          ownerPreview || willYouMarryMeReadyForGuest ? (
            <ProposalExperience
              content={willYouMarryMeContent}
              onCompleted={ownerPreview ? undefined : onChapterCompleted}
            />
          ) : (
            <ChapterPreparingState variant="scratch-cards" />
          )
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

  if (!isProtectedChapter && chapterPresentation.reducedMotion === true) {
    return <MotionConfig reducedMotion="always">{sectionNode}</MotionConfig>;
  }

  return sectionNode;
}
