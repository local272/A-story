"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { GardenChapterNode as ChapterNodeData } from "@/lib/garden/types";

interface GardenChapterNodeProps {
  chapter: ChapterNodeData;
  onSelect: (chapter: ChapterNodeData) => void;
  delayIndex?: number;
  /** Owner-only marker for a chapter that is not open to guests yet. */
  isPreview?: boolean;
}

export function GardenChapterNode({
  chapter,
  onSelect,
  delayIndex = 0,
  isPreview = false,
}: GardenChapterNodeProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(chapter)}
      aria-label={`Open ${chapter.title}: ${chapter.subtitle}`}
      initial={{ opacity: 0, scale: 0.85, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{
        duration: prefersReduced ? 0.2 : 0.6,
        delay: prefersReduced ? 0 : 0.12 + delayIndex * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={prefersReduced ? undefined : { scale: 1.06, y: -4 }}
      whileTap={{ scale: 0.94 }}
      className="group relative flex min-h-[48px] min-w-[48px] cursor-pointer flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 focus-visible:ring-offset-4 focus-visible:ring-offset-cream-50"
    >
      {/* Glowing botanical crest */}
      <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-rose-400/25 bg-white/80 shadow-[0_14px_34px_-12px_rgba(196,84,120,0.28)] transition-shadow duration-300 group-hover:border-rose-400/50 group-hover:shadow-[0_18px_40px_-10px_rgba(196,84,120,0.4)] sm:h-22 sm:w-22">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-full bg-blush-200/45 blur-md transition-transform duration-500 group-hover:scale-110"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={chapter.flowerSrc}
          alt=""
          width={62}
          height={62}
          decoding="async"
          draggable={false}
          className="relative h-14 w-14 select-none object-contain transition-transform duration-500 group-hover:rotate-6 sm:h-16 sm:w-16"
        />
        <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border border-rose-400/30 bg-cream-50 text-[11px] font-semibold text-rose-500 shadow-sm">
          {chapter.order}
        </span>
      </div>

      {/* Chapter title & subtitle pill */}
      <div className="mt-2.5 rounded-2xl border border-rose-400/20 bg-white/85 px-3.5 py-1.5 shadow-[0_8px_20px_-10px_rgba(159,59,92,0.22)] backdrop-blur-sm">
        {isPreview ? (
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-warm-300">
            {chapter.contentStatus === "preview" ? "Preview" : "Coming soon"}
          </p>
        ) : null}
        <p className="font-display text-base font-semibold leading-tight text-ink-900 sm:text-lg">
          {chapter.title}
        </p>
        <p className="text-[11px] leading-snug text-ink-500">
          {chapter.subtitle}
        </p>
      </div>
    </motion.button>
  );
}
