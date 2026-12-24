"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, RotateCcw, Sparkles } from "lucide-react";
import {
  FINAL_BIRTHDAY_MESSAGE_CONTENT,
  type FinalBirthdayMessageContent,
} from "@/lib/adventures/planned-chapters-data";
import { LetterToRoseCanvas } from "@/components/story/LetterToRoseCanvas";

interface FinalBirthdayMessageExperienceProps {
  content?: FinalBirthdayMessageContent;
}

export function FinalBirthdayMessageExperience({
  content = FINAL_BIRTHDAY_MESSAGE_CONTENT,
}: FinalBirthdayMessageExperienceProps) {
  const prefersReduced = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-4xl py-2">
      <AnimatePresence mode="wait">
        {!isOpen ? (
          <motion.div
            key="sealed-note"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.45 }}
            className="relative mx-auto max-w-2xl overflow-hidden rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-blush-100/75 to-blush-200/55 p-8 text-center shadow-[0_24px_55px_-22px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-10"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-rose-500">
              {content.eyebrow}
            </p>
            <div className="mx-auto my-6 flex h-20 w-20 items-center justify-center rounded-full border border-rose-400/35 bg-cream-50 text-rose-500 shadow-[0_12px_28px_-14px_rgba(196,84,120,0.45)]">
              <Heart className="h-8 w-8 fill-blush-200" />
            </div>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-700">
              {content.sealedPrompt}
            </p>
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="mt-7 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <Sparkles className="h-4 w-4" />
              {content.openLabel}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="opened-note"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.5 }}
            className="grid items-start gap-6 lg:grid-cols-[344px_1fr]"
          >
            <LetterToRoseCanvas
              salutation={content.salutation}
              openingLine={content.paragraphs[0] ?? ""}
            />

            <article className="relative overflow-hidden rounded-[2rem] border border-rose-400/25 bg-cream-50/95 p-7 text-left shadow-[0_24px_55px_-22px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-10">
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
                {content.eyebrow}
              </p>
              <p className="mt-4 font-display text-2xl font-medium text-ink-900 sm:text-3xl">
                {content.salutation}
              </p>
              <div className="mt-4 space-y-4 text-sm leading-relaxed text-ink-700 sm:text-base">
                {content.paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-rose-400/15 pt-5">
                <p className="font-display text-xl italic text-rose-600">
                  {content.closingSignature}
                </p>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {content.replayLabel}
                </button>
              </div>
            </article>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
