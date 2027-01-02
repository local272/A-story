"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, RotateCcw, Sparkles } from "lucide-react";
import {
  HeartBurst,
  type BurstInstance,
} from "@/components/design-system/HeartBurst";
import type { LoveReasonItem } from "@/lib/story/types";

const PETAL_FLOWERS = [
  "/flowers/flower-01.png",
  "/flowers/flower-02.png",
  "/flowers/flower-03.png",
  "/flowers/flower-04.png",
  "/flowers/flower-05.png",
  "/flowers/flower-06.png",
  "/flowers/flower-07.png",
  "/flowers/flower-08.png",
  "/flowers/flower-09.png",
  "/flowers/flower-10.png",
] as const;

const ALL_REASON_NUMBERS = Array.from({ length: 10 }, (_, idx) => idx + 1);
const CHAPTER_SLUG = "ten-reasons";

interface TenReasonsExperienceProps {
  items: LoveReasonItem[];
  viewedReasonNumbers?: number[];
  onReasonViewed?: (reasonNumber: number) => void;
  onCompleted?: (chapterSlug: string) => void;
  isChapterCompleted?: boolean;
}

export function TenReasonsExperience({
  items,
  viewedReasonNumbers,
  onReasonViewed,
  onCompleted,
  isChapterCompleted = false,
}: TenReasonsExperienceProps) {
  const prefersReduced = useReducedMotion();
  const [openedNumbers, setOpenedNumbers] = useState<number[]>([]);
  const [localViewedNumbers, setLocalViewedNumbers] = useState<number[]>([]);
  const [bursts, setBursts] = useState<BurstInstance[]>([]);
  const burstCounter = useRef(0);
  const burstTimersRef = useRef<number[]>([]);
  const completionSentRef = useRef(false);

  useEffect(() => {
    return () => {
      for (const timer of burstTimersRef.current) {
        window.clearTimeout(timer);
      }
      burstTimersRef.current = [];
    };
  }, []);

  // Always present all 10 interactive love-note slots (1..10)
  const slots = useMemo(() => {
    const byNumber = new Map(items.map((r) => [r.reasonNumber, r]));
    return Array.from({ length: 10 }, (_, idx) => {
      const num = idx + 1;
      const existing = byNumber.get(num);
      if (existing) return existing;

      return {
        id: `ph-reason-${num}`,
        reasonNumber: num,
        title: "A note for you soon",
        message: "A little love note will appear here soon.",
        isPublished: false,
        isPlaceholder: true,
      } satisfies LoveReasonItem;
    });
  }, [items]);

  const realReasonNumbers = useMemo(
    () =>
      new Set(
        slots
          .filter((slot) => !slot.isPlaceholder && slot.isPublished)
          .map((slot) => slot.reasonNumber),
      ),
    [slots],
  );

  // Durable viewed history is separate from openedNumbers, which only tracks
  // the current open/closed UI state. Placeholder slots never count as viewed.
  const viewedNumbers = useMemo(() => {
    const merged = new Set<number>([
      ...(viewedReasonNumbers ?? []),
      ...localViewedNumbers,
    ]);
    return Array.from(merged)
      .filter((num) => realReasonNumbers.has(num))
      .sort((a, b) => a - b);
  }, [localViewedNumbers, realReasonNumbers, viewedReasonNumbers]);

  const allReasonsViewed =
    realReasonNumbers.size === ALL_REASON_NUMBERS.length &&
    ALL_REASON_NUMBERS.every((num) => viewedNumbers.includes(num));

  useEffect(() => {
    if (isChapterCompleted) {
      completionSentRef.current = true;
      return;
    }
    if (completionSentRef.current || !allReasonsViewed) return;
    completionSentRef.current = true;
    onCompleted?.(CHAPTER_SLUG);
  }, [allReasonsViewed, isChapterCompleted, onCompleted]);

  const handleToggle = useCallback(
    (num: number) => {
      const wasOpen = openedNumbers.includes(num);
      setOpenedNumbers((prev) =>
        prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num],
      );

      // Record a reason only if it is a genuine published reason and opened
      // for the first time. Placeholder slots never contribute to completion.
      if (
        !wasOpen &&
        realReasonNumbers.has(num) &&
        !viewedNumbers.includes(num)
      ) {
        setLocalViewedNumbers((prev) =>
          prev.includes(num) ? prev : [...prev, num],
        );
        onReasonViewed?.(num);
      }

      const id = ++burstCounter.current;
      setBursts((prev) => [...prev.slice(-4), { id, x: 50, y: 20 }]);
      const timer = window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 900);
      burstTimersRef.current.push(timer);
    },
    [onReasonViewed, openedNumbers, realReasonNumbers, viewedNumbers],
  );

  const warmthRatio = viewedNumbers.length / 10;

  return (
    <div
      className="relative mx-auto w-full max-w-4xl space-y-6 rounded-[2.25rem] p-3 transition-colors duration-700 sm:p-5"
      style={{
        background: `radial-gradient(ellipse at 50% 0%, rgba(250,208,223,${(0.14 + warmthRatio * 0.28).toFixed(2)}), transparent 68%), radial-gradient(ellipse at 50% 100%, rgba(255,245,238,${(0.35 + warmthRatio * 0.35).toFixed(2)}), transparent 72%)`,
      }}
    >
      <div className="relative flex flex-wrap items-center justify-center gap-2.5">
        {allReasonsViewed ? (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-x-6 -inset-y-2 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.65)_0%,rgba(255,245,238,0.45)_52%,transparent_75%)] ${
              prefersReduced ? "opacity-80" : "node-bloom"
            }`}
          />
        ) : null}
        <span
          aria-live="polite"
          className={`relative inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium shadow-sm transition-colors duration-300 ${
            viewedNumbers.length === 10
              ? "border-rose-400/50 bg-blush-100/95 text-rose-600 shadow-[0_8px_24px_-10px_rgba(196,84,120,0.4)]"
              : "border-rose-400/25 bg-white/85 text-rose-600"
          }`}
        >
          <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
          {viewedNumbers.length === 10
            ? "All 10 love notes unfolded — Chapter complete"
            : `${openedNumbers.length} / 10 love notes unfolded`}
        </span>
        {openedNumbers.length > 0 ? (
          <button
            type="button"
            onClick={() => setOpenedNumbers([])}
            className="relative inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-300/35 bg-white/80 px-3 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Re-seal &amp; Replay
          </button>
        ) : null}
      </div>

      {allReasonsViewed ? (
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.15 : 0.45 }}
          className="vellum-sheet mx-auto max-w-2xl rounded-[1.75rem] border border-rose-300/50 bg-gradient-to-br from-cream-50 via-white to-blush-100/70 p-5 text-center shadow-[0_22px_50px_-20px_rgba(196,84,120,0.34)] sm:p-6"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500">
            Tenth Reason Finale · Pearl &amp; Rose
          </p>
          <p className="mt-1.5 font-display text-xl font-medium text-ink-900 sm:text-2xl">
            Ten reasons, kept in pearl and blush.
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600 sm:text-sm">
            Every note has been unfolded — tap any keepsake below to linger, or return to the garden whenever you are ready.
          </p>
        </motion.div>
      ) : null}

      <div className="relative grid gap-4 sm:grid-cols-2">
        <HeartBurst bursts={bursts} />

        {slots.map((reason, idx) => {
          const isOpen = openedNumbers.includes(reason.reasonNumber);
          const flowerSrc = PETAL_FLOWERS[idx % PETAL_FLOWERS.length];

          return (
            <motion.button
              key={reason.id}
              type="button"
              onClick={() => handleToggle(reason.reasonNumber)}
              aria-expanded={isOpen}
              aria-label={`Reason ${reason.reasonNumber}: ${isOpen ? reason.title : "Touch to unfold love note"}`}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.45,
                delay: prefersReduced ? 0 : Math.min(idx * 0.04, 0.2),
              }}
              whileHover={prefersReduced ? undefined : { y: -2 }}
              whileTap={{ scale: 0.98 }}
              className={`min-h-[92px] cursor-pointer rounded-[1.5rem] border p-5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 sm:p-6 ${
                isOpen
                  ? "vellum-sheet border-rose-400/50 shadow-[0_22px_46px_-20px_rgba(196,84,120,0.36)]"
                  : "botanical-surface border-rose-400/20 hover:border-rose-400/45 hover:shadow-[0_16px_34px_-18px_rgba(159,59,92,0.26)]"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <motion.div
                    animate={
                      prefersReduced
                        ? undefined
                        : isOpen
                          ? { rotate: 14, scale: 1.08 }
                          : { rotate: 0, scale: 1 }
                    }
                    transition={{ type: "spring", stiffness: 240, damping: 16 }}
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
                      isOpen
                        ? "border-rose-400/35 bg-blush-50"
                        : "border-rose-400/20 bg-cream-50/90"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={flowerSrc}
                      alt=""
                      width={34}
                      height={34}
                      decoding="async"
                      draggable={false}
                      className="h-8 w-8 select-none object-contain"
                    />
                  </motion.div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                      Keepsake {String(reason.reasonNumber).padStart(2, "0")}
                    </p>
                    <h2 className="font-display text-xl font-medium text-ink-900">
                      {isOpen ? reason.title : "Touch to unfold"}
                    </h2>
                  </div>
                </div>

                <Sparkles
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isOpen ? "text-rose-500" : "text-rose-300"
                  }`}
                />
              </div>

              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: prefersReduced ? 0 : -4 }}
                    animate={{ opacity: 1, height: "auto", y: 0 }}
                    exit={{ opacity: 0, height: 0, y: prefersReduced ? 0 : -2 }}
                    transition={{
                      duration: prefersReduced ? 0.15 : 0.34,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3.5 rounded-2xl border border-dashed border-rose-300/45 bg-white/75 px-4 py-3.5">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-400">
                        Pressed Note · {String(reason.reasonNumber).padStart(2, "0")}
                      </p>
                      <p className="text-sm leading-relaxed text-ink-700">
                        {reason.message}
                      </p>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
