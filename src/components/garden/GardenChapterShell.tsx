"use client";

import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Sparkles } from "lucide-react";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import BirthdayTreeExperience from "@/components/story/BirthdayTreeExperience";
import { MemoriesGalleryExperience } from "@/components/story/MemoriesGalleryExperience";
import { RelationshipTimelineExperience } from "@/components/story/RelationshipTimelineExperience";
import { TenReasonsExperience } from "@/components/story/TenReasonsExperience";
import type { GardenChapterNode } from "@/lib/garden/types";
import type { StoryContentBundle } from "@/lib/story/types";

interface GardenChapterShellProps {
  chapter: GardenChapterNode;
  storyContent: StoryContentBundle;
  onReturn: () => void;
}

export function GardenChapterShell({
  chapter,
  storyContent,
  onReturn,
}: GardenChapterShellProps) {
  const prefersReduced = useReducedMotion();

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
    chapter.slug === "birthday-cake";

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
      className="relative z-20 flex min-h-dvh flex-col justify-between px-5 py-6 sm:px-10 sm:py-8"
    >
      {/* Top return bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <button
          type="button"
          onClick={onReturn}
          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white/85 px-5 py-2.5 text-sm font-medium text-rose-600 shadow-[0_8px_22px_-10px_rgba(159,59,92,0.22)] transition hover:border-rose-400/60 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Garden
        </button>

        <span className="text-xs font-medium uppercase tracking-[0.22em] text-rose-500/80">
          {chapter.group} · {String(chapter.order).padStart(2, "0")}
        </span>
      </div>

      {/* Chapter Header + Content */}
      <div className="mx-auto my-auto flex w-full max-w-5xl flex-col items-center py-8 text-center">
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-rose-400/25 bg-white/85 shadow-[0_18px_40px_-14px_rgba(196,84,120,0.3)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-full bg-blush-200/50 blur-lg"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={chapter.flowerSrc}
            alt=""
            width={68}
            height={68}
            decoding="async"
            draggable={false}
            className="relative h-16 w-16 select-none object-contain"
          />
        </div>

        <p className="font-script text-3xl text-rose-500 sm:text-4xl">
          {chapter.subtitle}
        </p>
        <h1 className="mt-1 font-display text-4xl font-medium text-ink-900 sm:text-5xl">
          {chapter.title}
        </h1>

        <GoldDivider className="my-5" />

        {chapter.slug === "relationship-timeline" ? (
          <RelationshipTimelineExperience items={storyContent.timeline} />
        ) : chapter.slug === "memories-gallery" ? (
          <MemoriesGalleryExperience items={storyContent.memories} />
        ) : chapter.slug === "ten-reasons" ? (
          <TenReasonsExperience items={storyContent.reasons} />
        ) : chapter.slug === "birthday-cake" ? (
          <BirthdayTreeExperience />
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
