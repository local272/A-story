"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Gift, Heart, Maximize2, Minimize2, RotateCcw, Sparkles } from "lucide-react";
import {
  VIRTUAL_GIFTS_CONTENT,
  type VirtualGiftsContent,
} from "@/lib/adventures/planned-chapters-data";
import { DiamondArtBouquetCanvas } from "@/components/story/DiamondArtBouquetCanvas";

interface VirtualGiftsExperienceProps {
  content?: VirtualGiftsContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "virtual-gifts";

const TONE_STYLES = {
  blush: {
    box: "from-cream-50 via-blush-100/90 to-blush-200/75 border-rose-400/30",
    ribbon: "bg-rose-400/65",
    badge: "bg-blush-100 text-rose-600",
  },
  peach: {
    box: "from-cream-50 via-warm-100/90 to-warm-200/75 border-warm-300/45",
    ribbon: "bg-warm-300/80",
    badge: "bg-warm-100 text-rose-600",
  },
  rose: {
    box: "from-cream-50 via-blush-100/80 to-rose-300/35 border-rose-400/35",
    ribbon: "bg-rose-500/60",
    badge: "bg-blush-200/70 text-rose-600",
  },
} as const;

export function VirtualGiftsExperience({
  content = VIRTUAL_GIFTS_CONTENT,
  onCompleted,
}: VirtualGiftsExperienceProps) {
  const prefersReduced = useReducedMotion();
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [bouquetFullscreen, setBouquetFullscreen] = useState(false);
  const [showBouquetPopup, setShowBouquetPopup] = useState(false);
  const completedRef = useRef(false);

  const totalGifts = content.gifts.length;
  const allOpened = totalGifts > 0 && openedIds.length === totalGifts;

  useEffect(() => {
    if (allOpened && !completedRef.current && onCompleted) {
      completedRef.current = true;
      onCompleted(CHAPTER_SLUG);
    }
  }, [allOpened, onCompleted]);

  useEffect(() => {
    if (!allOpened) return;
    const openTimer = window.setTimeout(
      () => setBouquetFullscreen(true),
      prefersReduced ? 150 : 600,
    );
    const popupTimer = window.setTimeout(
      () => setShowBouquetPopup(true),
      prefersReduced ? 250 : 5400,
    );
    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(popupTimer);
    };
  }, [allOpened, prefersReduced]);

  useEffect(() => {
    if (!bouquetFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBouquetFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bouquetFullscreen]);

  const toggleGift = (id: string) => {
    setOpenedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleReset = () => {
    setBouquetFullscreen(false);
    setShowBouquetPopup(false);
    setOpenedIds([]);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 py-2">
      <div className="mx-auto max-w-xl text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
          {content.eyebrow}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-700">
          {content.intro}
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-white/85 px-4 py-1.5 text-xs font-medium text-rose-600 shadow-xs">
          <Gift className="h-3.5 w-3.5 text-rose-400" />
          <span>
            {openedIds.length} / {totalGifts} gifts unwrapped
          </span>
        </div>
      </div>

      <p className="text-center text-xs font-medium tracking-[0.14em] uppercase text-rose-500/80">
        {content.instruction}
      </p>
      <div className="rose-hairline mx-auto w-20" />

      <div className="grid gap-5 sm:grid-cols-3">
        {content.gifts.map((gift, index) => {
          const isOpen = openedIds.includes(gift.id);
          const tone = TONE_STYLES[gift.tone] ?? TONE_STYLES.blush;

          return (
            <motion.button
              key={gift.id}
              type="button"
              onClick={() => toggleGift(gift.id)}
              aria-expanded={isOpen}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.45,
                delay: prefersReduced ? 0 : index * 0.08,
              }}
              whileHover={prefersReduced || isOpen ? undefined : { y: -3 }}
              whileTap={{ scale: 0.98 }}
              className={`relative flex min-h-[220px] cursor-pointer flex-col justify-between overflow-hidden rounded-[1.75rem] border bg-gradient-to-b p-6 text-left shadow-[0_18px_40px_-22px_rgba(159,59,92,0.28)] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${tone.box}`}
            >
              {!isOpen ? (
                <>
                  {/* Decorative silk ribbon lines */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 opacity-25 ${tone.ribbon}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 opacity-25 ${tone.ribbon}`}
                  />

                  <div className="relative z-10 flex items-center justify-between">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${tone.badge}`}
                    >
                      {gift.ribbonLabel}
                    </span>
                    <Sparkles className="h-4 w-4 text-rose-400" />
                  </div>

                  <div className="relative z-10 my-auto flex flex-col items-center py-4 text-center">
                    <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/35 bg-cream-50/95 text-rose-500 shadow-[0_14px_26px_-12px_rgba(196,84,120,0.42),inset_0_1px_0_rgba(255,255,255,0.8)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105">
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 left-1/2 h-3 w-5 -translate-x-1/2 rounded-full border border-rose-400/40 bg-blush-100/90"
                      />
                      <Gift className="relative h-6 w-6" />
                    </div>
                    <p className="mt-3.5 font-display text-lg font-medium text-ink-900">
                      Tap to unwrap
                    </p>
                  </div>
                </>
              ) : (
                <motion.div
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: prefersReduced ? 0.15 : 0.35 }}
                  className="relative z-10 flex h-full flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${tone.badge}`}
                    >
                      Unwrapped
                    </span>
                    <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
                  </div>

                  <div className="mt-4 rounded-2xl border border-dashed border-rose-300/40 bg-white/75 p-3.5">
                    {gift.signedUrl || (gift.imagePath && gift.imagePath.startsWith("/")) ? (
                      <div className="mb-3 overflow-hidden rounded-xl border border-rose-300/30">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={gift.signedUrl || gift.imagePath}
                          alt={gift.title}
                          className="h-32 w-full object-cover"
                        />
                      </div>
                    ) : null}
                    <h2 className="font-display text-xl font-medium text-ink-900">
                      {gift.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-700">
                      {gift.message}
                    </p>
                  </div>
                </motion.div>
              )}
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence>
        {allOpened ? (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="silk-panel mx-auto max-w-lg rounded-[1.75rem] p-6 text-center"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
              {content.completedEyebrow}
            </p>
            <h3 className="mt-1.5 font-display text-2xl font-medium text-ink-900">
              {content.completedTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-700">
              {content.completedLine}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setBouquetFullscreen(true);
                  setShowBouquetPopup(true);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                View Bouquet Full Screen
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white px-5 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {content.replayLabel}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {bouquetFullscreen ? (
          <motion.div
            key="bouquet-fullscreen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="nocturne-rose-panel fixed inset-0 z-30 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden p-5 pb-7 text-center text-cream-50 sm:p-8"
          >
            <DiamondArtBouquetCanvas prefersReduced={Boolean(prefersReduced)} />
            <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-between sm:inset-x-6">
              <span className="rounded-full border border-blush-200/20 bg-black/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-blush-100">
                Lily &amp; Rose Bouquet
              </span>
              <button
                type="button"
                onClick={() => setBouquetFullscreen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/30 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50 transition hover:bg-black/65"
              >
                <Minimize2 className="h-3 w-3" />
                Exit Full Screen
              </button>
            </div>

            <AnimatePresence>
              {showBouquetPopup ? (
                <motion.div
                  key="bouquet-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-lg rounded-3xl border border-blush-200/25 bg-black/60 px-6 py-5 text-center shadow-2xl backdrop-blur-md"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-blush-200">
                    {content.completedEyebrow}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-medium text-cream-50 sm:text-3xl">
                    {content.completedTitle}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-blush-100/90">
                    {content.completedLine}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/35 bg-white/15 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {content.replayLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBouquetFullscreen(false)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/25 bg-black/40 px-4 py-1.5 text-xs font-medium text-blush-100 transition hover:bg-black/60"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      Back to Gifts
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
