"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, RotateCcw, Sparkles } from "lucide-react";
import {
  DEFAULT_PROPOSAL_CONTENT,
  type ProposalContent,
} from "@/lib/owner/planned-chapter-schemas";
import { GlowingHeartCanvas } from "@/components/story/GlowingHeartCanvas";

interface ProposalExperienceProps {
  content?: ProposalContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "will-you-marry-me";

/** Safe bounded positions inside the lower escape arena (never overlaps YES row). */
const ESCAPE_SLOTS: ReadonlyArray<{ leftPct: number; topPct: number }> = [
  { leftPct: 68, topPct: 16 },
  { leftPct: 14, topPct: 54 },
  { leftPct: 72, topPct: 58 },
  { leftPct: 22, topPct: 14 },
  { leftPct: 48, topPct: 60 },
  { leftPct: 8, topPct: 28 },
];

const CELEBRATION_PETALS = [0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336];

export function ProposalExperience({
  content = DEFAULT_PROPOSAL_CONTENT,
  onCompleted,
}: ProposalExperienceProps) {
  const prefersReduced = useReducedMotion();
  const [accepted, setAccepted] = useState(false);
  const [showAcceptedPopup, setShowAcceptedPopup] = useState(false);
  const [escapeCount, setEscapeCount] = useState(0);
  const [reducedNoTried, setReducedNoTried] = useState(false);
  const completedOnceRef = useRef(false);

  useEffect(() => {
    if (!accepted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(
      () => setShowAcceptedPopup(true),
      prefersReduced ? 200 : 2200,
    );
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(timer);
    };
  }, [accepted, prefersReduced]);

  const hasEscaped = escapeCount > 0;
  const currentSlot = ESCAPE_SLOTS[(escapeCount - 1) % ESCAPE_SLOTS.length];

  const handleEscapeNo = () => {
    if (accepted) return;
    if (prefersReduced) {
      setReducedNoTried(true);
      return;
    }
    setEscapeCount((prev) => prev + 1);
  };

  const handleAcceptYes = () => {
    setAccepted(true);
    if (!completedOnceRef.current) {
      completedOnceRef.current = true;
      onCompleted?.(CHAPTER_SLUG);
    }
  };

  const handleReplay = () => {
    setAccepted(false);
    setShowAcceptedPopup(false);
    setEscapeCount(0);
    setReducedNoTried(false);
  };

  return (
    <div className="mx-auto my-auto w-full max-w-2xl px-2 py-4">
      <AnimatePresence mode="wait">
        {!accepted ? (
          <motion.div
            key="proposal-question"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{
              duration: prefersReduced ? 0.2 : 0.65,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="silk-panel relative overflow-hidden rounded-[2.25rem] p-7 text-center sm:p-12"
          >
            {/* Soft romantic ambient halos */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-blush-200/65 blur-3xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full bg-warm-200/50 blur-3xl"
            />

            <motion.div
              animate={
                prefersReduced
                  ? undefined
                  : { scale: [1, 1.06, 1] }
              }
              transition={
                prefersReduced
                  ? undefined
                  : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
              }
              className="relative mx-auto mb-5 flex h-18 w-18 items-center justify-center rounded-full border border-rose-400/30 bg-cream-50/95 text-rose-500 shadow-[0_12px_28px_-12px_rgba(196,84,120,0.4)]"
            >
              {!prefersReduced ? (
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.38, 1], opacity: [0.45, 0, 0.45] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute inset-0 rounded-full border border-rose-300/65"
                />
              ) : null}
              <Heart className="h-8 w-8 fill-blush-200" />
            </motion.div>

            <p className="relative text-[11px] font-medium uppercase tracking-[0.26em] text-rose-500">
              {content.eyebrow}
            </p>
            <h1 className="relative mt-2.5 font-display text-4xl font-medium tracking-tight text-ink-900 sm:text-5xl">
              {content.question}
            </h1>
            <p className="relative mx-auto mt-4 max-w-md text-sm leading-relaxed text-ink-700 sm:text-base">
              {content.intro}
            </p>

            {/* Primary protected YES row + initial side-by-side NO */}
            <div className="relative z-10 mt-8 flex flex-wrap items-center justify-center gap-4">
              <motion.button
                type="button"
                data-testid="proposal-yes"
                onClick={handleAcceptYes}
                whileHover={prefersReduced ? undefined : { scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex min-h-[52px] min-w-[150px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-base font-semibold text-cream-50 shadow-[0_16px_38px_-10px_rgba(196,84,120,0.55)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/80"
              >
                <Heart className="h-4 w-4 fill-cream-50" />
                {content.yesLabel}
              </motion.button>

              {!hasEscaped ? (
                <button
                  type="button"
                  data-testid="proposal-no"
                  onPointerEnter={handleEscapeNo}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleEscapeNo();
                  }}
                  onClick={handleEscapeNo}
                  className="inline-flex min-h-[52px] min-w-[112px] cursor-pointer items-center justify-center rounded-full border border-rose-400/30 bg-white/90 px-6 py-3 text-sm font-medium text-ink-700 shadow-xs transition hover:border-rose-400/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                >
                  {content.noLabel}
                </button>
              ) : null}
            </div>

            {/* Reduced-motion accessible whisper */}
            {reducedNoTried ? (
              <p
                role="status"
                aria-live="polite"
                className="relative mt-4 text-xs font-medium italic text-rose-500"
              >
                {content.noWhisper}
              </p>
            ) : null}

            {/* Dedicated bounded escape arena strictly below YES so NO never covers YES */}
            {hasEscaped ? (
              <div
                aria-label="Playful response area"
                className="relative mt-4 h-28 w-full overflow-hidden rounded-2xl"
              >
                <motion.button
                  type="button"
                  data-testid="proposal-no"
                  animate={{
                    left: `${currentSlot.leftPct}%`,
                    top: `${currentSlot.topPct}%`,
                  }}
                  transition={{ type: "spring", stiffness: 320, damping: 22 }}
                  onPointerEnter={handleEscapeNo}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleEscapeNo();
                  }}
                  onClick={handleEscapeNo}
                  style={{ position: "absolute" }}
                  className="inline-flex min-h-[44px] min-w-[96px] cursor-pointer items-center justify-center rounded-full border border-rose-400/30 bg-white/95 px-5 py-2 text-sm font-medium text-ink-700 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                >
                  {content.noLabel}
                </motion.button>
              </div>
            ) : null}
          </motion.div>
        ) : (
          <motion.div
            key="proposal-accepted"
            data-testid="proposal-accepted"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: prefersReduced ? 0.2 : 0.65,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="nocturne-rose-panel fixed inset-0 z-30 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden p-5 pb-7 text-center text-cream-50 sm:p-8"
          >
            {/* Glowing particle heart canvas */}
            <GlowingHeartCanvas prefersReduced={Boolean(prefersReduced)} />
            {/* Celebratory rose-petal radial burst */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2"
            >
              {CELEBRATION_PETALS.map((angle, idx) => {
                const rad = (angle * Math.PI) / 180;
                const dist = 72 + (idx % 3) * 24;
                const tx = Math.cos(rad) * dist;
                const ty = Math.sin(rad) * dist;
                return (
                  <motion.span
                    key={angle}
                    initial={{ x: 0, y: 0, scale: 0.4, opacity: 0.9 }}
                    animate={
                      prefersReduced
                        ? { x: tx * 0.5, y: ty * 0.5, scale: 0.9, opacity: 0.5 }
                        : { x: tx, y: ty, scale: 1, opacity: 0 }
                    }
                    transition={{
                      duration: prefersReduced ? 0.2 : 1.5,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`absolute h-2.5 w-2.5 rounded-full ${
                      idx % 2 === 0 ? "bg-rose-400" : "bg-warm-300"
                    }`}
                  />
                );
              })}
            </div>

            <AnimatePresence>
              {showAcceptedPopup ? (
                <motion.div
                  key="proposal-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-lg rounded-3xl border border-blush-200/25 bg-black/55 px-6 py-5 text-center shadow-2xl backdrop-blur-md"
                >
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.26em] text-blush-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {content.acceptedEyebrow}
                  </p>
                  <h2 className="mt-1.5 font-display text-3xl font-medium text-cream-50 sm:text-4xl">
                    {content.acceptedTitle}
                  </h2>
                  <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-blush-100/90 sm:text-base">
                    {content.acceptedLine}
                  </p>

                  <button
                    type="button"
                    onClick={handleReplay}
                    className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-blush-200/35 bg-white/15 px-5 py-2 text-xs font-medium text-cream-50 shadow-xs transition hover:bg-white/25"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {content.replayLabel}
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
