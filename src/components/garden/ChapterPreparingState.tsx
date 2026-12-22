"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Heart, ImageIcon, Sparkles } from "lucide-react";

interface ChapterPreparingStateProps {
  variant: "photo-puzzle" | "scratch-cards";
}

export function ChapterPreparingState({ variant }: ChapterPreparingStateProps) {
  const prefersReduced = useReducedMotion();

  if (variant === "photo-puzzle") {
    return (
      <div className="mx-auto my-auto w-full max-w-lg px-2 py-6">
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.2 : 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-blush-100/75 to-blush-200/55 p-7 text-center shadow-[0_26px_60px_-24px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-10"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 left-1/2 h-40 w-56 -translate-x-1/2 rounded-full bg-blush-200/60 blur-3xl"
          />

          {/* 3x3 Puzzle Frame Vignette */}
          <div className="relative mx-auto mb-6 flex h-32 w-32 items-center justify-center rounded-3xl border border-rose-400/25 bg-cream-50/90 p-3 shadow-[0_14px_30px_-16px_rgba(159,59,92,0.25)]">
            <div className="grid h-full w-full grid-cols-3 gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((tile) => {
                const isCenter = tile === 4;
                if (isCenter) {
                  return (
                    <motion.div
                      key={tile}
                      animate={
                        prefersReduced
                          ? undefined
                          : { y: [0, -3, 0], opacity: [0.75, 1, 0.75] }
                      }
                      transition={
                        prefersReduced
                          ? undefined
                          : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
                      }
                      className="flex items-center justify-center rounded-lg border border-dashed border-rose-400/55 bg-blush-200/65 text-rose-500"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </motion.div>
                  );
                }
                return (
                  <div
                    key={tile}
                    className={`rounded-lg border border-rose-400/15 ${
                      tile % 2 === 0 ? "bg-blush-100/90" : "bg-warm-100/80"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-rose-500">
            being framed with care
          </p>
          <h2 className="mt-2 font-display text-3xl font-medium text-ink-900 sm:text-4xl">
            Our Photo Puzzle
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-700">
            A favorite photograph is being chosen and tucked into nine quiet
            pieces, ready to come together for you soon.
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-cream-50/90 px-4 py-1.5 text-xs font-medium text-rose-600 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-rose-400" />
            Waiting for the final photograph
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto my-auto w-full max-w-lg px-2 py-6">
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReduced ? 0.2 : 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-[2rem] border border-rose-400/25 bg-gradient-to-b from-cream-50/95 via-warm-100/70 to-blush-100/80 p-7 text-center shadow-[0_26px_60px_-24px_rgba(159,59,92,0.22)] backdrop-blur-md sm:p-10"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-14 left-1/2 h-40 w-60 -translate-x-1/2 rounded-full bg-warm-200/55 blur-3xl"
        />

        {/* Fanned Trio of Sealed Keepsake Cards */}
        <div className="relative mx-auto mb-6 flex h-32 w-44 items-center justify-center">
          <div className="absolute left-3 h-24 w-18 -rotate-10 rounded-2xl border border-rose-400/25 bg-blush-100/95 shadow-sm" />
          <div className="absolute right-3 h-24 w-18 rotate-10 rounded-2xl border border-rose-400/25 bg-warm-100/95 shadow-sm" />
          <motion.div
            animate={
              prefersReduced
                ? undefined
                : { y: [0, -3, 0], scale: [1, 1.02, 1] }
            }
            transition={
              prefersReduced
                ? undefined
                : { duration: 3.6, repeat: Infinity, ease: "easeInOut" }
            }
            className="relative flex h-26 w-20 flex-col items-center justify-center rounded-2xl border border-rose-400/35 bg-gradient-to-b from-cream-50 to-blush-200/80 shadow-[0_14px_28px_-14px_rgba(159,59,92,0.3)]"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-400/30 bg-cream-50/95 text-rose-500">
              <Heart className="h-4 w-4 fill-blush-200" />
            </div>
            <span className="mt-2 h-1 w-8 rounded-full bg-rose-300/60" />
          </motion.div>
        </div>

        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-rose-500">
          sealed with love
        </p>
        <h2 className="mt-2 font-display text-3xl font-medium text-ink-900 sm:text-4xl">
          Scratch Cards
        </h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-700">
          Little promises and sweet surprises are being tucked behind these
          sealed cards, waiting for the moment they open to you.
        </p>

        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-cream-50/90 px-4 py-1.5 text-xs font-medium text-rose-600 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-rose-400" />
          Waiting for personal promises
        </div>
      </motion.div>
    </div>
  );
}
