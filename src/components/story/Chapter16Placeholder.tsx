"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import {
  DEFAULT_FUTURE_CHAPTER_CONTENT,
  type FutureChapterContent,
} from "@/lib/owner/planned-chapter-schemas";

interface Chapter16PlaceholderProps {
  content?: FutureChapterContent;
}

export function Chapter16Placeholder({
  content = DEFAULT_FUTURE_CHAPTER_CONTENT,
}: Chapter16PlaceholderProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="mx-auto my-auto w-full max-w-lg px-2 py-6">
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: prefersReduced ? 0.2 : 0.55,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative overflow-hidden rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-blush-100/75 to-warm-100/65 p-8 text-center shadow-[0_26px_60px_-24px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-11"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 h-44 w-60 -translate-x-1/2 rounded-full bg-blush-200/55 blur-3xl"
        />

        <motion.div
          animate={
            prefersReduced
              ? undefined
              : { scale: [1, 1.04, 1], opacity: [0.85, 1, 0.85] }
          }
          transition={
            prefersReduced
              ? undefined
              : { duration: 4, repeat: Infinity, ease: "easeInOut" }
          }
          className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-rose-400/25 bg-cream-50/90 shadow-[0_14px_30px_-16px_rgba(159,59,92,0.25)]"
        >
          <Sparkles className="h-7 w-7 text-rose-400" />
        </motion.div>

        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-rose-500">
          {content.eyebrow}
        </p>
        <h2 className="mt-2 font-display text-3xl font-medium text-ink-900 sm:text-4xl">
          {content.title}
        </h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-700">
          {content.description}
        </p>

        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-cream-50/90 px-4 py-1.5 text-xs font-medium text-rose-600 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-rose-400" />
          {content.badgeLabel}
        </div>
      </motion.div>
    </div>
  );
}
