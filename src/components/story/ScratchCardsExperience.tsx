"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import type { ScratchCardsContent } from "@/lib/adventures/types";

interface ScratchCardsExperienceProps {
  content: ScratchCardsContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "scratch-cards";

interface ScratchFoilProps {
  index: number;
  title?: string;
  onReveal: (index: number) => void;
}

function ScratchFoilOverlay({ index, title, onReveal }: ScratchFoilProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const movedRef = useRef(false);
  const strokeCountRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = (canvas.width = canvas.offsetWidth || 280);
    const h = (canvas.height = canvas.offsetHeight || 160);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#fad0df");
    grad.addColorStop(0.5, "#fbe0cc");
    grad.addColorStop(1, "#f3adc5");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, []);

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    strokeCountRef.current += 1;
    if (strokeCountRef.current >= 14) {
      onReveal(index);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      onPointerDown={(e) => {
        scratchingRef.current = true;
        movedRef.current = false;
        scratchAt(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!scratchingRef.current) return;
        movedRef.current = true;
        scratchAt(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        scratchingRef.current = false;
        if (!movedRef.current) {
          onReveal(index);
        }
      }}
      onPointerCancel={() => {
        scratchingRef.current = false;
      }}
      className="absolute inset-0 h-full w-full touch-none rounded-[24px] opacity-90"
      title={title ? `Scratch ${title}` : `Scratch card ${index + 1}`}
    />
  );
}

export function ScratchCardsExperience({
  content,
  onCompleted,
}: ScratchCardsExperienceProps) {
  const prefersReduced = useReducedMotion() ?? false;

  const total = content.cards.length;
  const [stage, setStage] = useState<"intro" | "cards">("intro");
  const [revealed, setRevealed] = useState<boolean[]>(() =>
    Array(total).fill(false),
  );
  const [completed, setCompleted] = useState(false);
  const [runId, setRunId] = useState(0);

  const completedRef = useRef(false);
  const firedRef = useRef(false);
  const revealedCount = revealed.filter(Boolean).length;

  const reset = useCallback(() => {
    setRevealed(Array(total).fill(false));
    setCompleted(false);
    completedRef.current = false;
  }, [total]);

  const begin = useCallback(() => {
    reset();
    setStage("cards");
  }, [reset]);

  const replay = useCallback(() => {
    reset();
    setRunId((prev) => prev + 1);
    setStage("cards");
  }, [reset]);

  const revealCard = useCallback((index: number) => {
    setRevealed((prev) => {
      if (prev[index]) return prev;
      const next = [...prev];
      next[index] = true;
      return next;
    });
  }, []);

  useEffect(() => {
    if (
      stage === "cards" &&
      total > 0 &&
      revealedCount === total &&
      !completedRef.current
    ) {
      completedRef.current = true;
      setCompleted(true);
      if (!firedRef.current && onCompleted) {
        firedRef.current = true;
        onCompleted(CHAPTER_SLUG);
      }
    }
  }, [stage, total, revealedCount, onCompleted]);

  const fadeDuration = prefersReduced ? 0.18 : 0.42;
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="relative w-full overflow-hidden">
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col px-4 pb-8 pt-5 sm:px-6">
        <AnimatePresence mode="wait" initial={false}>
          {stage === "intro" ? (
            <motion.div
              key="scratch-intro"
              initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
              transition={{ duration: fadeDuration, ease }}
              className="botanical-surface mx-auto mt-6 w-full max-w-xl rounded-[2rem] px-5 py-8 text-center sm:px-9 sm:py-10"
            >
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-rose-400/30 bg-cream-50/90 text-rose-500 shadow-[0_10px_24px_-14px_rgba(196,84,120,0.45)]">
                <Sparkles className="h-6 w-6" />
              </div>
              {content.isSampleContent ? (
                <p className="mt-4 flex w-fit mx-auto items-center gap-2 rounded-full border border-warm-300/45 bg-warm-200/45 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-rose-600">
                  <Sparkles className="h-3 w-3 text-warm-300" />
                  Temporary sample cards
                </p>
              ) : null}
              <p className="mt-5 font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                {content.eyebrow}
              </p>
              <h2 className="mt-1 font-display text-3xl font-medium leading-tight text-ink-900 sm:text-4xl">
                {content.title}
              </h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-700 sm:text-base">
                {content.intro}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] uppercase tracking-[0.18em] text-rose-500/90">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Sparkles className="h-3 w-3 text-rose-400" />
                  {total} cards
                </span>
              </div>

              <button
                type="button"
                onClick={begin}
                disabled={total === 0}
                className="mt-7 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_36px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {content.startLabel}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="scratch-cards"
              initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: fadeDuration, ease }}
              className="mt-5 flex flex-col"
            >
              <div className="text-center">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                  {content.eyebrow}
                </p>
                <h2 className="font-display text-2xl font-medium text-ink-900 sm:text-3xl">
                  {content.title}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-700">
                  {content.instruction}
                </p>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {content.cards.map((card, index) => {
                  const isRevealed = revealed[index];
                  return (
                    <motion.button
                      key={card.id}
                      type="button"
                      onClick={() => revealCard(index)}
                      disabled={isRevealed}
                      aria-pressed={isRevealed}
                      aria-label={
                        isRevealed
                          ? `Card ${index + 1} revealed: ${card.message}`
                          : `Sealed card ${index + 1}. Tap to reveal.`
                      }
                      initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: prefersReduced ? 0.15 : 0.35,
                        delay: prefersReduced ? 0 : index * 0.06,
                        ease,
                      }}
                      className={`relative min-h-[160px] cursor-pointer overflow-hidden rounded-[24px] border p-5 text-left transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 disabled:cursor-default ${
                        isRevealed
                          ? "border-dashed border-rose-400/40 bg-[#fffdfb]/95 shadow-[0_16px_38px_-20px_rgba(159,59,92,0.34)]"
                          : "border-rose-400/30 bg-gradient-to-br from-blush-200 via-warm-100 to-rose-200 shadow-[0_14px_34px_-22px_rgba(159,59,92,0.42)] hover:brightness-105"
                      }`}
                    >
                      {!isRevealed ? (
                        <>
                          <ScratchFoilOverlay
                            index={index}
                            title={card.title}
                            onReveal={revealCard}
                          />
                          {!prefersReduced ? (
                            <motion.span
                              aria-hidden="true"
                              initial={{ x: "-120%" }}
                              animate={{ x: "220%" }}
                              transition={{
                                duration: 2.8,
                                delay: index * 0.45,
                                repeat: Infinity,
                                repeatDelay: 3.4,
                                ease: "easeInOut",
                              }}
                              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                            />
                          ) : null}
                          <div className="pointer-events-none relative flex h-full flex-col items-center justify-center gap-2 text-center">
                            <span className="grid h-10 w-10 place-items-center rounded-full border border-white/60 bg-white/40 text-rose-600">
                              <Sparkles className="h-4 w-4" />
                            </span>
                            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-600">
                              {card.title?.trim() || `Card ${index + 1}`}
                            </span>
                            <span className="text-xs text-rose-600/80">
                              Scratch or tap to reveal
                            </span>
                          </div>
                        </>
                      ) : (
                        <AnimatePresence initial={false}>
                          <motion.div
                            key={`revealed-${runId}-${index}`}
                            initial={
                              prefersReduced
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.96, y: 6 }
                            }
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            transition={{ duration: prefersReduced ? 0.15 : 0.38, ease }}
                            className="flex h-full flex-col justify-between"
                          >
                            <div>
                              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-rose-500/80">
                                {card.title?.trim() ||
                                  `Promise No. ${String(index + 1).padStart(2, "0")}`}
                              </p>
                              <p className="font-sans text-sm leading-relaxed text-ink-700">
                                {card.message}
                              </p>
                            </div>
                            {card.isSample ? (
                              <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-rose-500/70">
                                Temporary sample
                              </p>
                            ) : null}
                          </motion.div>
                        </AnimatePresence>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <div className="mt-5 text-center">
                <p className="text-[11px] uppercase tracking-[0.18em] text-ink-500">
                  {revealedCount} / {total} revealed
                </p>
              </div>

              <AnimatePresence initial={false}>
                {completed ? (
                  <motion.div
                    key={`scratch-complete-${runId}`}
                    initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: prefersReduced ? 0.2 : 0.5, ease }}
                    className="botanical-surface relative mt-6 overflow-hidden rounded-[1.75rem] p-5 text-center"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-12 left-1/2 h-32 w-64 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.55)_0%,rgba(251,224,204,0.28)_55%,transparent_75%)]"
                    />
                    <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                      {content.completedEyebrow}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-medium leading-snug text-ink-900">
                      {content.completedTitle}
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-700">
                      {content.completedLine}
                    </p>
                    {content.isSampleContent ? (
                      <p className="mt-2 text-[10px] uppercase tracking-[0.16em] text-rose-500/70">
                        Temporary sample messages
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={replay}
                      className="mt-4 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {content.replayLabel}
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {completed
          ? `${content.completedTitle} ${content.completedLine}`
          : `${revealedCount} of ${total} revealed.`}
      </div>
    </div>
  );
}
