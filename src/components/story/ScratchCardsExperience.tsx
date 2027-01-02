"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import {
  SCRATCH_REVEAL_THRESHOLD,
  computeScratchedRatio,
} from "@/lib/adventures/scratch-area";
import type { ScratchCardsContent } from "@/lib/adventures/types";

interface ScratchCardsExperienceProps {
  content: ScratchCardsContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "scratch-cards";

interface ScratchFoilProps {
  index: number;
  title?: string;
  prefersReduced: boolean;
  onReveal: (index: number) => void;
}

interface FoilParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
}

function ScratchFoilOverlay({
  index,
  title,
  prefersReduced,
  onReveal,
}: ScratchFoilProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastCheckMsRef = useRef(0);
  const revealedRef = useRef(false);
  const particlesRef = useRef<FoilParticle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const pCanvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const w = (canvas.width = canvas.offsetWidth || 280);
    const h = (canvas.height = canvas.offsetHeight || 168);
    if (pCanvas) {
      pCanvas.width = w;
      pCanvas.height = h;
    }

    // Realistic pearl-silver & dusty-rose metallic coating
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#e9dfe4");
    grad.addColorStop(0.32, "#f7edf1");
    grad.addColorStop(0.65, "#d8ccd3");
    grad.addColorStop(1, "#ead8df");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle metallic diagonal reflection band
    const sheen = ctx.createLinearGradient(0, h * 0.15, w, h * 0.85);
    sheen.addColorStop(0, "rgba(255,255,255,0)");
    sheen.addColorStop(0.45, "rgba(255,255,255,0.34)");
    sheen.addColorStop(0.55, "rgba(255,255,255,0.08)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Fine procedural foil grain
    for (let i = 0; i < 420; i++) {
      const gx = ((i * 73) % w);
      const gy = ((i * 137) % h);
      ctx.fillStyle =
        i % 2 === 0 ? "rgba(255,255,255,0.22)" : "rgba(155,120,136,0.12)";
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }

    // Embossed card title & prompt on the coating itself
    ctx.strokeStyle = "rgba(180, 128, 148, 0.28)";
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = "rgba(140, 62, 92, 0.85)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      (title?.trim() || `CARD ${index + 1}`).toUpperCase(),
      w / 2,
      h / 2 - 10,
    );
    ctx.fillStyle = "rgba(140, 62, 92, 0.65)";
    ctx.font = '500 11px system-ui, -apple-system, sans-serif';
    ctx.fillText("Scratch gently to reveal", w / 2, h / 2 + 12);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [index, title]);

  const startParticleLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const step = () => {
      const pCanvas = particleCanvasRef.current;
      if (!pCanvas) {
        rafRef.current = null;
        return;
      }
      const pCtx = pCanvas.getContext("2d");
      if (!pCtx) {
        rafRef.current = null;
        return;
      }

      pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
      const next: FoilParticle[] = [];
      for (const pt of particlesRef.current) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.14;
        pt.life -= 0.06;
        if (pt.life > 0) {
          pCtx.fillStyle = `rgba(222, 198, 210, ${pt.life.toFixed(2)})`;
          pCtx.fillRect(pt.x, pt.y, pt.size, pt.size);
          next.push(pt);
        }
      }
      particlesRef.current = next;
      if (next.length > 0) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, []);

  const checkCoverage = useCallback(
    (force = false) => {
      if (revealedRef.current) return;
      const now = performance.now();
      if (!force && now - lastCheckMsRef.current < 110) return;
      lastCheckMsRef.current = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const ratio = computeScratchedRatio(img.data, 4);
      if (ratio >= SCRATCH_REVEAL_THRESHOLD) {
        revealedRef.current = true;
        onReveal(index);
      }
    },
    [index, onReveal],
  );

  const scratchTo = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealedRef.current) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000000";
    ctx.fillStyle = "#000000";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 40;

    const prev = lastPointRef.current;
    ctx.beginPath();
    if (prev) {
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle natural jagged edge bristles
    for (let b = 0; b < 3; b++) {
      const ox = (Math.sin(x * 0.3 + b * 2.1) * 9);
      const oy = (Math.cos(y * 0.3 + b * 1.7) * 9);
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    lastPointRef.current = { x, y };

    if (!prefersReduced && particlesRef.current.length < 24) {
      for (let i = 0; i < 2; i++) {
        particlesRef.current.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 2.6,
          vy: -Math.random() * 1.6,
          size: 2 + Math.random() * 2,
          life: 0.9,
        });
      }
      startParticleLoop();
    }

    checkCoverage(false);
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        data-scratch-canvas={index}
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic pointer events without active pointerId
          }
          scratchingRef.current = true;
          lastPointRef.current = null;
          scratchTo(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!scratchingRef.current) return;
          e.preventDefault();
          scratchTo(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          scratchingRef.current = false;
          lastPointRef.current = null;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          checkCoverage(true);
        }}
        onPointerCancel={() => {
          scratchingRef.current = false;
          lastPointRef.current = null;
          checkCoverage(true);
        }}
        className="absolute inset-0 z-10 h-full w-full cursor-crosshair touch-none rounded-[24px]"
        title={title ? `Scratch ${title}` : `Scratch card ${index + 1}`}
      />
      <canvas
        ref={particleCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-[24px]"
      />
    </>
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
                    <motion.div
                      key={`${runId}-${card.id}`}
                      initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: prefersReduced ? 0.15 : 0.35,
                        delay: prefersReduced ? 0 : index * 0.06,
                        ease,
                      }}
                      className={`relative min-h-[172px] overflow-hidden rounded-[24px] border p-5 text-left transition-all duration-300 ${
                        isRevealed
                          ? "border-dashed border-rose-400/45 bg-[#fffdfb]/95 shadow-[0_16px_38px_-20px_rgba(159,59,92,0.34)]"
                          : "border-rose-300/40 bg-[#fffdfb]/95 shadow-[0_14px_34px_-22px_rgba(159,59,92,0.42)]"
                      }`}
                    >
                      {/* Underlying content gradually uncovered as foil is scratched */}
                      <div className="flex h-full flex-col justify-between">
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
                      </div>

                      {!isRevealed ? (
                        <>
                          <ScratchFoilOverlay
                            index={index}
                            title={card.title}
                            prefersReduced={Boolean(prefersReduced)}
                            onReveal={revealCard}
                          />
                          <button
                            type="button"
                            onClick={() => revealCard(index)}
                            aria-label={`Reveal card ${index + 1}: ${card.title?.trim() || `Card ${index + 1}`}`}
                            className="sr-only focus:not-sr-only focus:absolute focus:bottom-2 focus:right-2 focus:z-30 focus:rounded-full focus:bg-white focus:px-3 focus:py-1 focus:text-xs focus:font-semibold focus:text-rose-600 focus:shadow"
                          >
                            Reveal
                          </button>
                        </>
                      ) : null}
                    </motion.div>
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
