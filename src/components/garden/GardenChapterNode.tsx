"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Lock } from "lucide-react";
import type { GardenChapterNode as ChapterNodeData } from "@/lib/garden/types";

interface GardenChapterNodeProps {
  chapter: ChapterNodeData;
  onSelect: (chapter: ChapterNodeData) => void;
  delayIndex?: number;
  /** Owner-only marker for a chapter that is not open to guests yet. */
  isPreview?: boolean;
  /** When true, the chapter is locked and cannot be opened. */
  locked?: boolean;
  /** When true, the guest has completed this chapter. */
  completed?: boolean;
  /** When true, this is the next sequential chapter awaiting the guest. */
  isCurrent?: boolean;
}

export function GardenChapterNode({
  chapter,
  onSelect,
  delayIndex = 0,
  isPreview = false,
  locked = false,
  completed = false,
  isCurrent = false,
}: GardenChapterNodeProps) {
  const prefersReduced = useReducedMotion();

  if (locked) {
    return (
      <motion.button
        type="button"
        disabled
        onClick={() => {
          // Locked chapters never open.
        }}
        aria-disabled="true"
        aria-label={`Chapter ${chapter.order} (locked)`}
        initial={{ opacity: 0, scale: 0.85, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{
          duration: prefersReduced ? 0.2 : 0.6,
          delay: prefersReduced ? 0 : 0.12 + delayIndex * 0.08,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="group relative flex min-h-[48px] min-w-[10rem] cursor-default flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 focus-visible:ring-offset-4 focus-visible:ring-offset-cream-50"
      >
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-rose-400/30 bg-blush-100/95 ring-4 ring-cream-50/75 shadow-[0_12px_26px_-12px_rgba(196,84,120,0.28),inset_0_1px_0_rgba(255,255,255,0.85)] md:backdrop-blur-sm">
          <span className="font-display text-lg font-semibold text-rose-600/90 sm:text-xl">
            {chapter.order}
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-rose-400/35 bg-cream-50 text-rose-500 shadow-sm"
          >
            <Lock className="h-3 w-3" />
          </span>
        </div>
      </motion.button>
    );
  }

  const crestToneClass = completed
    ? "border-warm-300/65 bg-cream-50/95 ring-4 ring-cream-50/80 shadow-[0_14px_34px_-12px_rgba(196,84,120,0.26),0_0_26px_-6px_rgba(240,185,150,0.48)] group-hover:border-rose-400/55"
    : isCurrent
      ? "border-rose-400/55 bg-cream-50/95 ring-4 ring-blush-200/70 shadow-[0_16px_38px_-10px_rgba(196,84,120,0.38)] group-hover:border-rose-500/70"
      : "border-rose-400/25 bg-cream-50/95 ring-4 ring-cream-50/75 shadow-[0_14px_34px_-12px_rgba(196,84,120,0.28)] group-hover:border-rose-400/50 group-hover:shadow-[0_18px_40px_-10px_rgba(196,84,120,0.4)]";

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(chapter)}
      aria-label={`Open ${chapter.title}: ${chapter.subtitle}${completed ? " (completed)" : ""}`}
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
      <div
        className={`relative flex h-20 w-20 items-center justify-center rounded-full border transition-shadow duration-300 sm:h-22 sm:w-22 md:backdrop-blur-sm ${crestToneClass}`}
      >
        {isCurrent ? (
          <span
            aria-hidden="true"
            className="node-bloom pointer-events-none absolute -inset-3 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.75)_0%,rgba(251,224,204,0.38)_48%,transparent_72%)]"
          />
        ) : (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-2.5 rounded-full transition-transform duration-500 group-hover:scale-110 ${
              completed
                ? "bg-[radial-gradient(circle,rgba(251,224,204,0.65)_0%,transparent_70%)]"
                : "bg-[radial-gradient(circle,rgba(250,208,223,0.48)_0%,transparent_70%)]"
            }`}
          />
        )}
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
        <span
          className={`absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold shadow-sm ${
            completed
              ? "border-warm-300/70 bg-warm-200/90 text-rose-600"
              : "border-rose-400/30 bg-cream-50 text-rose-500"
          }`}
        >
          {chapter.order}
        </span>
        {completed ? (
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-warm-300/70 bg-cream-50 text-rose-500 shadow-sm"
          >
            <Check className="h-3 w-3" strokeWidth={2.5} />
          </span>
        ) : null}
      </div>

      {/* Chapter title & subtitle pill */}
      <div
        className={`mt-2.5 rounded-2xl border bg-cream-50/95 px-3.5 py-1.5 transition-shadow duration-300 md:backdrop-blur-sm ${
          isCurrent
            ? "border-rose-400/55 shadow-[0_12px_28px_-10px_rgba(196,84,120,0.34)]"
            : completed
              ? "border-warm-300/55 shadow-[0_10px_24px_-12px_rgba(240,185,150,0.36)]"
              : "border-rose-400/20 shadow-[0_8px_20px_-10px_rgba(159,59,92,0.22)]"
        }`}
      >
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
