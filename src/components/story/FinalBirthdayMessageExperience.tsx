"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, Minimize2, RotateCcw, Sparkles } from "lucide-react";
import {
  FINAL_BIRTHDAY_MESSAGE_CONTENT,
  type FinalBirthdayMessageContent,
} from "@/lib/adventures/planned-chapters-data";
import {
  MultilingualRoseCanvas,
  type RoseStage,
} from "@/components/story/MultilingualRoseCanvas";

const ROSE_STAGES: readonly RoseStage[] = ["bud", "stem", "bloom", "read", "love"];

interface FinalBirthdayMessageExperienceProps {
  content?: FinalBirthdayMessageContent;
}

export function FinalBirthdayMessageExperience({
  content = FINAL_BIRTHDAY_MESSAGE_CONTENT,
}: FinalBirthdayMessageExperienceProps) {
  const prefersReduced = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [stage, setStage] = useState<RoseStage>("bud");
  const [showNotePopup, setShowNotePopup] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (prefersReduced) {
      const t = window.setTimeout(() => setShowNotePopup(true), 200);
      return () => window.clearTimeout(t);
    }
    if (stage === "love") {
      const t = window.setTimeout(() => setShowNotePopup(true), 900);
      return () => window.clearTimeout(t);
    }
  }, [isOpen, prefersReduced, stage]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setShowNotePopup(false);
        setStage("bud");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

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
            className="vellum-sheet relative mx-auto max-w-2xl overflow-hidden rounded-[2rem] p-8 text-center sm:p-11"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-rose-500">
              {content.eyebrow}
            </p>
            <div className="rose-hairline mx-auto mt-3 w-16" />
            <motion.div
              animate={
                prefersReduced
                  ? undefined
                  : { scale: [1, 1.05, 1], boxShadow: ["0 12px 28px -14px rgba(196,84,120,0.45)", "0 18px 36px -12px rgba(196,84,120,0.65)", "0 12px 28px -14px rgba(196,84,120,0.45)"] }
              }
              transition={prefersReduced ? undefined : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
              className="mx-auto my-6 flex h-20 w-20 items-center justify-center rounded-full border border-rose-400/35 bg-cream-50 text-rose-500 shadow-[0_12px_28px_-14px_rgba(196,84,120,0.45)]"
            >
              <Heart className="h-8 w-8 fill-blush-200" />
            </motion.div>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-700">
              {content.sealedPrompt}
            </p>
            <button
              type="button"
              onClick={() => {
                setStage("bud");
                setShowNotePopup(false);
                setIsOpen(true);
              }}
              className="mt-7 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <Sparkles className="h-4 w-4" />
              {content.openLabel}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="opened-note"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.5 }}
            className="nocturne-rose-panel fixed inset-0 z-30 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden p-5 pb-7 text-cream-50 sm:p-8"
          >
            <MultilingualRoseCanvas
              prefersReduced={Boolean(prefersReduced)}
              onStageChange={setStage}
            />

            {/* Top stage pill bar */}
            <div className="absolute inset-x-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2 sm:inset-x-6">
              <div className="flex items-center gap-1 rounded-full border border-blush-200/20 bg-black/45 px-2.5 py-1 backdrop-blur-xs">
                {ROSE_STAGES.map((s) => (
                  <span
                    key={s}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] transition ${
                      stage === s
                        ? "bg-rose-500 text-cream-50"
                        : "text-blush-200/65"
                    }`}
                  >
                    {s}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {!showNotePopup ? (
                  <button
                    type="button"
                    onClick={() => setShowNotePopup(true)}
                    className="rounded-full border border-blush-200/30 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-blush-100 transition hover:bg-black/65"
                  >
                    Show Note
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setShowNotePopup(false);
                    setStage("bud");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/30 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50 transition hover:bg-black/65"
                >
                  <Minimize2 className="h-3 w-3" />
                  Close
                </button>
              </div>
            </div>

            <AnimatePresence>
              {showNotePopup ? (
                <motion.article
                  key="rose-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 max-h-[48dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-blush-200/25 bg-black/65 p-6 text-left shadow-2xl backdrop-blur-md sm:p-8"
                >
                  <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-blush-200">
                    {content.eyebrow}
                  </p>
                  <p className="mt-2 font-display text-2xl font-medium text-cream-50 sm:text-3xl">
                    {content.salutation}
                  </p>
                  <div className="mt-3 space-y-3 text-sm leading-relaxed text-blush-100/90 sm:text-base">
                    {content.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-blush-200/20 pt-4">
                    <p className="font-display text-xl italic text-blush-200">
                      {content.closingSignature}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        setShowNotePopup(false);
                        setStage("bud");
                      }}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-blush-200/35 bg-white/15 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {content.replayLabel}
                    </button>
                  </div>
                </motion.article>
              ) : null}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
