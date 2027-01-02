"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Maximize2, Minimize2, RotateCcw, Sparkles } from "lucide-react";
import {
  CONFETTI_FIREWORKS_CONTENT,
  type ConfettiFireworksContent,
} from "@/lib/adventures/planned-chapters-data";
import { AsciiFireworksSkyCanvas } from "@/components/story/AsciiFireworksSkyCanvas";

interface BurstPoint {
  id: number;
  xPct: number;
  yPct: number;
}

interface ConfettiFireworksExperienceProps {
  content?: ConfettiFireworksContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "confetti-fireworks";
const PETAL_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const PETAL_COLORS = ["#e07a9a", "#f3adc5", "#f0b996", "#c45478", "#fad0df"];

export function ConfettiFireworksExperience({
  content = CONFETTI_FIREWORKS_CONTENT,
  onCompleted,
}: ConfettiFireworksExperienceProps) {
  const prefersReduced = useReducedMotion();
  const nextId = useRef(1);
  const completedRef = useRef(false);
  const [bursts, setBursts] = useState<BurstPoint[]>([
    { id: 0, xPct: 50, yPct: 44 },
  ]);
  const [wishCount, setWishCount] = useState(1);
  const burstTarget = content.burstTarget ?? 5;
  const effectStyle = content.effectStyle ?? "mixed";
  const [skyMode, setSkyMode] = useState<"skyline" | "petals">(
    effectStyle === "petals" || effectStyle === "sparkles" ? "petals" : "skyline",
  );
  const [isFullscreen, setIsFullscreen] = useState(
    effectStyle !== "petals" && effectStyle !== "sparkles",
  );
  const [showFinalePopup, setShowFinalePopup] = useState(false);
  const finaleReached = wishCount >= burstTarget;

  useEffect(() => {
    if (!finaleReached) return;
    const timer = window.setTimeout(
      () => setShowFinalePopup(true),
      prefersReduced ? 200 : 1800,
    );
    return () => window.clearTimeout(timer);
  }, [finaleReached, prefersReduced]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (finaleReached && !completedRef.current && onCompleted) {
      completedRef.current = true;
      onCompleted(CHAPTER_SLUG);
    }
  }, [finaleReached, onCompleted]);

  const handleReplay = () => {
    nextId.current = 1;
    setShowFinalePopup(false);
    setBursts([{ id: 0, xPct: 50, yPct: 44 }]);
    setWishCount(1);
  };

  const spawnBurst = (xPct: number, yPct: number) => {
    const id = nextId.current++;
    setWishCount((prev) => prev + 1);
    setBursts((prev) => [...prev.slice(-6), { id, xPct, yPct }]);
  };

  const handleSkyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(15, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100));
    spawnBurst(xPct, yPct);
  };

  const handleLaunchButton = () => {
    const offset = ((wishCount * 19) % 56) + 22;
    const yOffset = ((wishCount * 13) % 36) + 24;
    spawnBurst(offset, yOffset);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 py-2">
      <div className="mx-auto max-w-xl text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
          {content.eyebrow}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-700">
          {content.intro}
        </p>
      </div>

      {/* Interactive Twilight-Blush Celebration Sky */}
      <div
        role="button"
        tabIndex={0}
        aria-label={content.skyHint}
        onClick={handleSkyClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleLaunchButton();
          }
        }}
        className={
          isFullscreen
            ? "nocturne-rose-panel fixed inset-0 z-30 h-dvh w-screen cursor-pointer overflow-hidden focus:outline-none"
            : "nocturne-rose-panel relative h-72 w-full cursor-pointer overflow-hidden rounded-[2rem] ring-1 ring-inset ring-blush-200/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 sm:h-84"
        }
      >
        {/* Soft ambient horizon glow without heavy mobile blur */}
        {skyMode === "skyline" ? (
          <AsciiFireworksSkyCanvas
            launches={bursts}
            prefersReduced={Boolean(prefersReduced)}
          />
        ) : null}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-[radial-gradient(ellipse_at_50%_100%,rgba(240,185,150,0.45)_0%,transparent_72%)]"
        />
        <div className="absolute inset-x-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2 sm:inset-x-6">
          <span className="pointer-events-none rounded-full border border-blush-200/20 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-blush-100/90">
            Evening Sky · {bursts.length > 0 ? "Blooming" : "Tap Anywhere"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSkyMode((prev) => (prev === "skyline" ? "petals" : "skyline"));
              }}
              className="rounded-full border border-blush-200/30 bg-black/35 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50/90 transition hover:bg-black/55"
            >
              {skyMode === "skyline" ? "ASCII Skyline" : "Blush Bursts"}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFullscreen((prev) => !prev);
              }}
              aria-label={isFullscreen ? "Exit full screen" : "Enter full screen"}
              className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/30 bg-black/35 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50/90 transition hover:bg-black/55"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3 w-3" />
                  Exit Full Screen
                </>
              ) : (
                <>
                  <Maximize2 className="h-3 w-3" />
                  Full Screen
                </>
              )}
            </button>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[18%] top-[22%] h-1.5 w-1.5 rounded-full bg-rose-400/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-[22%] top-[28%] h-1.5 w-1.5 rounded-full bg-warm-300/65"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[32%] top-[16%] h-1 w-1 rounded-full bg-rose-500/35"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-[35%] top-[18%] h-1 w-1 rounded-full bg-rose-400/40"
        />

        <AnimatePresence>
          {bursts.map((burst) => (
            <div
              key={burst.id}
              style={{ left: `${burst.xPct}%`, top: `${burst.yPct}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            >
              <motion.span
                initial={{ scale: 0.2, opacity: 0.85 }}
                animate={
                  prefersReduced
                    ? { scale: 1, opacity: 0.45 }
                    : { scale: 2.8, opacity: 0 }
                }
                transition={{ duration: prefersReduced ? 0.2 : 1.15, ease: "easeOut" }}
                className="block h-12 w-12 rounded-full border border-rose-400/45 bg-blush-200/40"
              />
              {PETAL_ANGLES.map((angle, i) => {
                const rad = (angle * Math.PI) / 180;
                const dist = 46 + (i % 3) * 18;
                const tx = Math.cos(rad) * dist;
                const ty = Math.sin(rad) * dist;
                const color = PETAL_COLORS[i % PETAL_COLORS.length];

                return (
                  <motion.span
                    key={angle}
                    initial={{ x: 0, y: 0, scale: 0.5, opacity: 0.95 }}
                    animate={
                      prefersReduced
                        ? { x: tx * 0.45, y: ty * 0.45, scale: 1, opacity: 0.7 }
                        : { x: tx, y: ty + 14, scale: 0.85, opacity: 0 }
                    }
                    transition={{
                      duration: prefersReduced ? 0.2 : 1.25,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ backgroundColor: color }}
                    className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${
                      effectStyle === "sparkles" ||
                      (effectStyle === "mixed" && i % 2 === 1)
                        ? "h-2 w-2 rotate-45 rounded-[2px]"
                        : "h-2.5 w-2.5 rounded-full"
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </AnimatePresence>

        {isFullscreen ? (
          <div className="absolute inset-x-0 bottom-5 z-10 flex flex-col items-center gap-3 px-4 text-center">
            {!showFinalePopup ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLaunchButton();
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-2.5 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.55)] transition hover:brightness-105"
              >
                <Sparkles className="h-4 w-4" />
                {content.launchLabel} ({wishCount}/{burstTarget})
              </button>
            ) : null}

            <AnimatePresence>
              {showFinalePopup ? (
                <motion.div
                  key="fireworks-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl border border-blush-200/25 bg-black/60 px-6 py-5 text-center shadow-2xl backdrop-blur-md"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-blush-200">
                    {content.eyebrow}
                  </p>
                  <h2 className="mt-1.5 font-display text-2xl font-medium text-cream-50 sm:text-3xl">
                    {content.celebrationTitle}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-blush-100/90">
                    {content.celebrationLine}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleReplay}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/35 bg-white/15 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {content.replayLabel ?? "Celebrate again"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullscreen(false)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/25 bg-black/40 px-4 py-1.5 text-xs font-medium text-blush-100 transition hover:bg-black/60"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      Exit Full Screen
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            <span className="rounded-full border border-rose-400/20 bg-cream-50/90 px-4 py-1 text-[11px] font-medium text-rose-600 shadow-xs">
              {content.skyHint}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-4 text-center">
        <button
          type="button"
          onClick={handleLaunchButton}
          className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
        >
          <Sparkles className="h-4 w-4" />
          {content.launchLabel} ({wishCount})
        </button>

        <div className="max-w-md pt-1">
          <h2 className="font-display text-2xl font-medium text-ink-900">
            {content.celebrationTitle}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
            {content.celebrationLine}
          </p>
          {finaleReached ? (
            <button
              type="button"
              onClick={handleReplay}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white px-5 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {content.replayLabel ?? "Celebrate again"}
            </button>
          ) : (
            <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-rose-500/80">
              {wishCount} / {burstTarget} wishes sent
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
