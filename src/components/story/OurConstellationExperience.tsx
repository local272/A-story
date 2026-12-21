"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, RotateCcw, Sparkles } from "lucide-react";
import type { OurConstellationContent } from "@/lib/adventures/types";

interface OurConstellationExperienceProps {
  content: OurConstellationContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "our-constellation";
const MESSAGE_VISIBLE_MS = 5200;
const COMPLETION_DELAY_MS = 700;

const STAR_GLYPH_PATH =
  "M12 1.8 14 9.9 22.2 12 14 14.1 12 22.2 10 14.1 1.8 12 10 9.9Z";

const NEBULA_GLOWS = [
  "left-[-10%] top-[-12%] h-[70%] w-[70%] bg-[#6a3a86]",
  "right-[-14%] top-[18%] h-[62%] w-[62%] bg-[#3c3f8f]",
  "bottom-[-16%] left-[18%] h-[60%] w-[60%] bg-[#8a3a6a]",
];

/** Deterministic math keeps server and client stars identical. */
function pseudoRandom(index: number, salt: number): number {
  const value = ((index + 1) * 9301 + salt * 49297) % 233280;
  return value / 233280;
}

const SKY_STARS = Array.from({ length: 54 }, (_, index) => ({
  id: index,
  x: pseudoRandom(index, 1) * 100,
  y: pseudoRandom(index, 2) * 100,
  size: 1 + pseudoRandom(index, 3) * 1.9,
  opacity: 0.22 + pseudoRandom(index, 4) * 0.55,
  delay: pseudoRandom(index, 5) * 5,
  duration: 2.6 + pseudoRandom(index, 6) * 3.4,
}));

const DRIFT_PARTICLES = Array.from({ length: 12 }, (_, index) => ({
  id: index,
  x: pseudoRandom(index, 7) * 100,
  y: 12 + pseudoRandom(index, 8) * 86,
  size: 1.5 + pseudoRandom(index, 9) * 2,
  delay: pseudoRandom(index, 10) * 6,
  duration: 9 + pseudoRandom(index, 11) * 8,
  drift: 8 + pseudoRandom(index, 12) * 18,
}));

function StarGlyph({
  lit,
  index,
  reduced,
}: {
  lit: boolean;
  index: number;
  reduced: boolean;
}) {
  return (
    <motion.span
      aria-hidden="true"
      className="relative flex items-center justify-center"
      initial={false}
      animate={{ scale: lit ? 1.18 : 1 }}
      transition={{ duration: reduced ? 0 : 0.35, ease: "easeOut" }}
    >
      <span
        className={`absolute h-9 w-9 rounded-full blur-md transition-colors duration-500 ${
          lit ? "bg-[#ffdca8]/70" : "bg-[#b9a5e8]/20"
        }`}
      />
      <svg
        width="23"
        height="23"
        viewBox="0 0 24 24"
        className={`relative transition-colors duration-500 ${
          lit
            ? "text-[#ffe6bd] drop-shadow-[0_0_6px_rgba(255,214,158,0.85)]"
            : "text-[#cbbcf0]/70"
        }`}
      >
        <path d={STAR_GLYPH_PATH} fill="currentColor" />
      </svg>
      {lit ? null : (
        <span className="absolute -right-2.5 -top-2.5 text-[9px] font-semibold text-blush-200/55">
          {index + 1}
        </span>
      )}
    </motion.span>
  );
}

export function OurConstellationExperience({
  content,
  onCompleted,
}: OurConstellationExperienceProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const total = content.stars.length;

  const [activated, setActivated] = useState<string[]>([]);
  const [messageId, setMessageId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const activatedRef = useRef<Set<string>>(new Set());
  const completedRef = useRef(false);
  const messageTimerRef = useRef<number | null>(null);
  const completionTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (messageTimerRef.current !== null) {
      window.clearTimeout(messageTimerRef.current);
      messageTimerRef.current = null;
    }
    if (completionTimerRef.current !== null) {
      window.clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const allActivated = total > 0 && activated.length === total;
  const messageStar = messageId
    ? (content.stars.find((star) => star.id === messageId) ?? null)
    : null;
  const messageIndex = messageStar
    ? content.stars.findIndex((star) => star.id === messageStar.id)
    : -1;

  const activate = useCallback(
    (starId: string) => {
      // A ref guard stops a fast double tap from lighting the same star twice.
      if (activatedRef.current.has(starId)) return;
      activatedRef.current.add(starId);

      const next = Array.from(activatedRef.current);
      setActivated(next);
      setMessageId(starId);

      if (messageTimerRef.current !== null) {
        window.clearTimeout(messageTimerRef.current);
      }
      messageTimerRef.current = window.setTimeout(() => {
        setMessageId((current) => (current === starId ? null : current));
        messageTimerRef.current = null;
      }, MESSAGE_VISIBLE_MS);

      if (next.length === total) {
        if (completionTimerRef.current !== null) {
          window.clearTimeout(completionTimerRef.current);
        }
        completionTimerRef.current = window.setTimeout(
          () => {
            setCompleted(true);
            completionTimerRef.current = null;
            if (!completedRef.current && onCompleted) {
              completedRef.current = true;
              onCompleted(CHAPTER_SLUG);
            }
          },
          prefersReduced ? 120 : COMPLETION_DELAY_MS,
        );
      }
    },
    [onCompleted, prefersReduced, total],
  );

  const reset = useCallback(() => {
    clearTimers();
    activatedRef.current = new Set();
    setActivated([]);
    setMessageId(null);
    setCompleted(false);
  }, [clearTimers]);

  const announcement = completed
    ? `${content.completedTitle} ${content.completedLine}`
    : messageStar
      ? `Star lit. ${messageStar.message}`
      : "";

  return (
    <div className="relative flex min-h-[calc(100dvh-11rem)] w-full flex-col justify-center overflow-hidden py-6">
      {/* Midnight sky */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,#33204f_0%,#1d1130_42%,#0d0716_100%)]" />
        {NEBULA_GLOWS.map((nebula) => (
          <div
            key={nebula}
            className={`absolute rounded-full opacity-25 blur-3xl ${nebula}`}
          />
        ))}
        {SKY_STARS.map((star) => (
          <motion.span
            key={star.id}
            className="absolute rounded-full bg-[#f6ecff]"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: star.size,
              height: star.size,
            }}
            initial={{ opacity: star.opacity }}
            animate={
              prefersReduced
                ? { opacity: star.opacity }
                : { opacity: [star.opacity, 1, star.opacity] }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : {
                    duration: star.duration,
                    delay: star.delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
          />
        ))}
        {DRIFT_PARTICLES.map((particle) => (
          <motion.span
            key={particle.id}
            className="absolute rounded-full bg-[#f3c9d9]"
            style={{
              left: `${particle.x}%`,
              top: `${particle.y}%`,
              width: particle.size,
              height: particle.size,
            }}
            initial={{ opacity: 0.15 }}
            animate={
              prefersReduced
                ? { opacity: 0.25 }
                : {
                    opacity: [0.12, 0.45, 0.12],
                    y: [0, -particle.drift, 0],
                  }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : {
                    duration: particle.duration,
                    delay: particle.delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
          />
        ))}
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {content.isSampleContent ? (
            <p className="flex w-fit items-center gap-2 rounded-full border border-blush-200/25 bg-white/10 px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-blush-100/80 backdrop-blur-sm">
              <Sparkles className="h-3 w-3 text-[#ffe6bd]" />
              Temporary sample constellation
            </p>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-medium text-blush-100/85 backdrop-blur-sm">
            <Sparkles className="h-3 w-3 text-[#ffe6bd]" />
            {activated.length} / {total} stars lit
          </span>
        </div>

        <div className="mt-4 text-center">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-[#f3b9cf] sm:text-xs">
            {content.eyebrow}
          </p>
          <h2 className="mt-1 font-display text-3xl font-medium text-[#fff6ea] sm:text-4xl">
            {content.title}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-blush-100/70 sm:text-sm">
            {content.intro}
          </p>
        </div>

        <div className="relative mx-auto mt-3 aspect-square w-full max-w-[360px] sm:max-w-[430px]">
          {completed ? (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={
                prefersReduced
                  ? { opacity: 0.75, scale: 1 }
                  : { opacity: [0.5, 0.85, 0.5], scale: 1 }
              }
              transition={
                prefersReduced
                  ? { duration: 0.25 }
                  : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
              }
              className="pointer-events-none absolute inset-[-10%] rounded-full bg-[radial-gradient(circle_at_center,rgba(243,166,196,0.32)_0%,rgba(255,230,189,0.12)_45%,transparent_70%)]"
            />
          ) : null}

          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <filter
                id="constellation-glow"
                x="-50%"
                y="-50%"
                width="200%"
                height="200%"
              >
                <feGaussianBlur stdDeviation="1.1" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient
                id="constellation-line"
                x1="0"
                y1="0"
                x2="1"
                y2="1"
              >
                <stop offset="0%" stopColor="#ffe6bd" />
                <stop offset="100%" stopColor="#f3a6c4" />
              </linearGradient>
            </defs>

            {content.stars.map((star, index) => {
              const next = content.stars[(index + 1) % total];
              if (!next) return null;

              const closing = index === total - 1;
              const visible =
                activated.includes(star.id) &&
                activated.includes(next.id) &&
                (!closing || allActivated);
              if (!visible) return null;

              return (
                <motion.line
                  key={`${star.id}-${next.id}`}
                  x1={star.xPct}
                  y1={star.yPct}
                  x2={next.xPct}
                  y2={next.yPct}
                  stroke="url(#constellation-line)"
                  strokeWidth={0.55}
                  strokeLinecap="round"
                  filter="url(#constellation-glow)"
                  initial={{
                    pathLength: prefersReduced ? 1 : 0,
                    opacity: 0,
                  }}
                  animate={{ pathLength: 1, opacity: 0.9 }}
                  transition={{
                    duration: prefersReduced ? 0 : 0.55,
                    ease: "easeOut",
                  }}
                />
              );
            })}
          </svg>

          {content.stars.map((star, index) => {
            const lit = activated.includes(star.id);

            return (
              <div
                key={star.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${star.xPct}%`, top: `${star.yPct}%` }}
              >
                <motion.button
                  type="button"
                  onClick={() => activate(star.id)}
                  aria-pressed={lit}
                  aria-label={
                    lit
                      ? `Star ${index + 1} of ${total}, lit. ${star.message}`
                      : `Light star ${index + 1} of ${total}`
                  }
                  title={star.label}
                  whileHover={prefersReduced ? undefined : { scale: 1.12 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.94 }}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe6bd]/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#160c24]"
                >
                  <StarGlyph lit={lit} index={index} reduced={prefersReduced} />
                </motion.button>
              </div>
            );
          })}
        </div>

        <div className="relative mt-2 min-h-[138px]">
          <AnimatePresence mode="wait">
            {completed ? (
              <motion.div
                key="constellation-complete"
                initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: prefersReduced ? 0.18 : 0.5,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mx-auto max-w-lg rounded-[26px] border border-[#ffe6bd]/25 bg-white/[0.07] px-5 py-5 text-center backdrop-blur-md"
              >
                <div className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-[#ffe6bd]/35 bg-[#ffe6bd]/10">
                  <Heart className="h-4 w-4 fill-[#f3a6c4] text-[#f3a6c4]" />
                </div>
                <p className="mt-2 font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-[#f3b9cf] sm:text-xs">
                  {content.completedEyebrow}
                </p>
                <h3 className="font-display text-2xl font-medium text-[#fff6ea]">
                  {content.completedTitle}
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-blush-100/75">
                  {content.completedLine}
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#f3a6c4] to-[#ffe6bd] px-6 py-2.5 text-xs font-semibold text-[#2a1330] shadow-[0_12px_28px_-12px_rgba(255,214,158,0.55)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffe6bd]/80"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {content.replayLabel}
                </button>
              </motion.div>
            ) : messageStar ? (
              <motion.div
                key={messageStar.id}
                initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: prefersReduced ? 0 : -8 }}
                transition={{
                  duration: prefersReduced ? 0.15 : 0.35,
                  ease: "easeOut",
                }}
                className="mx-auto max-w-lg rounded-[26px] border border-white/15 bg-white/[0.07] px-5 py-4 text-center backdrop-blur-md"
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#ffe6bd]/80">
                  Star {messageIndex + 1} of {total}
                </p>
                <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#fff6ea] sm:text-base">
                  “{messageStar.message}”
                </p>
                {messageStar.isSample ? (
                  <p className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-blush-200/50">
                    Temporary sample message
                  </p>
                ) : null}
              </motion.div>
            ) : (
              <motion.p
                key="constellation-hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReduced ? 0.15 : 0.35 }}
                className="pt-9 text-center text-xs leading-relaxed text-blush-100/55"
              >
                {content.instruction}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
